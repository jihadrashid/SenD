/**
 * Sentinel-2 Tile Downloader (GEE App)
 * 
 * Interactive tool for downloading least-cloudy Sentinel-2 SR
 * imagery per MGRS tile, split into bi-monthly composites.
 * 
 * Bands exported per image = B2, B3, B4, B8 (10m resolution)
 * 
 * Author: [Your Name]
 * License: MIT
 */

// ─────────────────────────────────────────────────────────────
// Batch download dependency
// ─────────────────────────────────────────────────────────────
var batch = require('users/fitoprincipe/geetools:batch');

// ─────────────────────────────────────────────────────────────
// State variables
// ─────────────────────────────────────────────────────────────
var drawnGeometry = null;
var discoveredTiles = [];

// ─────────────────────────────────────────────────────────────
// UI Panel Setup
// ─────────────────────────────────────────────────────────────
var panel = ui.Panel({
  style: {
    width: '340px',
    padding: '12px'
  }
});

var titleLabel = ui.Label({
  value: 'Sentinel-2 Tile Downloader',
  style: {
    fontWeight: 'bold',
    fontSize: '18px',
    margin: '0 0 8px 0'
  }
});

var descLabel = ui.Label({
  value: 'Download least-cloudy Sentinel-2 images per tile and bi-monthly period.',
  style: {fontSize: '12px', color: 'gray', margin: '0 0 12px 0'}
});

// ─────────────────────────────────────────────────────────────
// Year selector
// ─────────────────────────────────────────────────────────────
var yearLabel = ui.Label('Select Year');
var yearSelect = ui.Select({
  items: ['2019', '2020', '2021', '2022', '2023', '2024', '2025'],
  value: '2023',
  style: {stretch: 'horizontal'}
});

// ─────────────────────────────────────────────────────────────
// Month range selectors
// ─────────────────────────────────────────────────────────────
var monthNames = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
var monthItems = monthNames.map(function(name, i) {
  return {label: name, value: String(i + 1)};
});

var startMonthLabel = ui.Label('Start Month');
var startMonthSelect = ui.Select({
  items: monthItems,
  value: '1',
  style: {stretch: 'horizontal'}
});

var endMonthLabel = ui.Label('End Month');
var endMonthSelect = ui.Select({
  items: monthItems,
  value: '12',
  style: {stretch: 'horizontal'}
});

// ─────────────────────────────────────────────────────────────
// Cloud threshold slider
// ─────────────────────────────────────────────────────────────
var cloudLabel = ui.Label('Max Cloud Cover (%)');
var cloudSlider = ui.Slider({
  min: 0,
  max: 100,
  value: 100,
  step: 5,
  style: {stretch: 'horizontal'}
});

// ─────────────────────────────────────────────────────────────
// Tile input (manual override)
// ─────────────────────────────────────────────────────────────
var tileLabel = ui.Label('MGRS Tiles (comma separated, or leave blank to auto-detect)');
var tileInput = ui.Textbox({
  placeholder: 'e.g. 46QCM, 46QBK',
  style: {stretch: 'horizontal'}
});

// ─────────────────────────────────────────────────────────────
// Google Drive folder name
// ─────────────────────────────────────────────────────────────
var folderLabel = ui.Label('Google Drive Folder Name');
var folderInput = ui.Textbox({
  value: 'Sentinel2_Export',
  style: {stretch: 'horizontal'}
});

// ─────────────────────────────────────────────────────────────
// Export scale
// ─────────────────────────────────────────────────────────────
var scaleLabel = ui.Label('Export Scale (meters)');
var scaleSelect = ui.Select({
  items: ['10', '20', '30', '60'],
  value: '10',
  style: {stretch: 'horizontal'}
});

// ─────────────────────────────────────────────────────────────
// Status label
// ─────────────────────────────────────────────────────────────
var statusLabel = ui.Label({
  value: '',
  style: {color: 'green', fontSize: '12px', margin: '8px 0 0 0'}
});

// ─────────────────────────────────────────────────────────────
// Band selection helper
// ─────────────────────────────────────────────────────────────
function selectBands(image) {
  return image.select(['B2', 'B3', 'B4', 'B8']);
}

// ─────────────────────────────────────────────────────────────
// Discover tiles from drawn geometry
// ─────────────────────────────────────────────────────────────
function discoverTiles(geometry, year, startMonth, endMonth) {
  var startDate = year + '-' + pad(startMonth) + '-01';
  var endDay = ee.Date(year + '-' + pad(endMonth) + '-01')
                .advance(1, 'month').format('YYYY-MM-dd');

  var collection = ee.ImageCollection('COPERNICUS/S2_SR')
    .filterDate(startDate, endDay)
    .filterBounds(geometry)
    .map(selectBands);

  return collection.distinct(['MGRS_TILE'])
    .aggregate_array('MGRS_TILE');
}

// ─────────────────────────────────────────────────────────────
// Zero-pad month numbers
// ─────────────────────────────────────────────────────────────
function pad(num) {
  return (parseInt(num) < 10) ? '0' + num : '' + num;
}

// ─────────────────────────────────────────────────────────────
// Build bi-monthly least-cloudy collection
// ─────────────────────────────────────────────────────────────
function buildCollection(geometry, tiles, year, startMonth, endMonth, maxCloud) {
  var startDate = year + '-' + pad(startMonth) + '-01';
  var endDay = ee.Date(year + '-' + pad(endMonth) + '-01')
                .advance(1, 'month').format('YYYY-MM-dd');

  var baseCollection = ee.ImageCollection('COPERNICUS/S2_SR')
    .filterDate(startDate, endDay)
    .filterBounds(geometry)
    .filter(ee.Filter.lte('CLOUDY_PIXEL_PERCENTAGE', maxCloud))
    .map(selectBands);

  var monthStart = parseInt(startMonth);
  var monthEnd = parseInt(endMonth);
  var months = [];
  for (var m = monthStart; m <= monthEnd; m++) {
    months.push(m);
  }

  var imageList = [];

  tiles.forEach(function(tile) {
    var tileFilter = ee.Filter.eq('MGRS_TILE', tile);

    months.forEach(function(month) {
      // First half of the month (days 1 to 15)
      var firstHalf = baseCollection
        .filter(ee.Filter.calendarRange(month, month, 'month'))
        .filter(ee.Filter.calendarRange(1, 15, 'day_of_month'))
        .filter(tileFilter)
        .sort('CLOUDY_PIXEL_PERCENTAGE', true);

      var firstCount = firstHalf.size();
      var firstImage = ee.Algorithms.If(
        firstCount.gt(0),
        firstHalf.first().set('source_tile', tile)
                 .set('period', tile + '_M' + pad(month) + '_H1'),
        null
      );

      // Second half of the month (days 16 to 31)
      var secondHalf = baseCollection
        .filter(ee.Filter.calendarRange(month, month, 'month'))
        .filter(ee.Filter.calendarRange(16, 31, 'day_of_month'))
        .filter(tileFilter)
        .sort('CLOUDY_PIXEL_PERCENTAGE', true);

      var secondCount = secondHalf.size();
      var secondImage = ee.Algorithms.If(
        secondCount.gt(0),
        secondHalf.first().set('source_tile', tile)
                  .set('period', tile + '_M' + pad(month) + '_H2'),
        null
      );

      imageList.push(ee.Image(firstImage));
      imageList.push(ee.Image(secondImage));
    });
  });

  // Filter out any null entries
  var collection = ee.ImageCollection.fromImages(imageList)
    .filter(ee.Filter.notNull(['system:time_start']));

  return collection;
}

// ─────────────────────────────────────────────────────────────
// Discover Tiles button
// ─────────────────────────────────────────────────────────────
var discoverButton = ui.Button({
  label: 'Discover Tiles in ROI',
  style: {stretch: 'horizontal', color: 'blue'},
  onClick: function() {
    if (!drawnGeometry) {
      statusLabel.setValue('Draw a rectangle on the map first.');
      statusLabel.style().set('color', 'red');
      return;
    }
    statusLabel.setValue('Searching for tiles...');
    statusLabel.style().set('color', 'gray');

    var year = yearSelect.getValue();
    var sm = startMonthSelect.getValue();
    var em = endMonthSelect.getValue();

    discoverTiles(drawnGeometry, year, sm, em).evaluate(function(result) {
      if (!result || result.length === 0) {
        statusLabel.setValue('No tiles found. Adjust area or dates.');
        statusLabel.style().set('color', 'red');
        return;
      }
      discoveredTiles = result;
      tileInput.setValue(result.join(', '));
      statusLabel.setValue('Found ' + result.length + ' tile(s).');
      statusLabel.style().set('color', 'green');
    });
  }
});

// ─────────────────────────────────────────────────────────────
// Preview button
// ─────────────────────────────────────────────────────────────
var previewButton = ui.Button({
  label: 'Preview on Map',
  style: {stretch: 'horizontal'},
  onClick: function() {
    var tiles = parseTiles();
    if (!tiles || tiles.length === 0) {
      statusLabel.setValue('Enter tiles or discover them first.');
      statusLabel.style().set('color', 'red');
      return;
    }
    if (!drawnGeometry) {
      statusLabel.setValue('Draw a rectangle on the map first.');
      statusLabel.style().set('color', 'red');
      return;
    }

    statusLabel.setValue('Building preview...');
    statusLabel.style().set('color', 'gray');

    var year = yearSelect.getValue();
    var sm = startMonthSelect.getValue();
    var em = endMonthSelect.getValue();
    var maxCloud = cloudSlider.getValue();

    var collection = buildCollection(drawnGeometry, tiles, year, sm, em, maxCloud);

    collection.size().evaluate(function(count) {
      if (!count || count === 0) {
        statusLabel.setValue('No images found. Try relaxing filters.');
        statusLabel.style().set('color', 'red');
        return;
      }

      var visParams = {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000};
      Map.layers().reset();
      Map.addLayer(collection.median().clip(drawnGeometry), visParams, 'Preview Median');
      statusLabel.setValue(count + ' images found. Ready to export.');
      statusLabel.style().set('color', 'green');
    });
  }
});

// ─────────────────────────────────────────────────────────────
// Export button
// ─────────────────────────────────────────────────────────────
var exportButton = ui.Button({
  label: 'Export to Google Drive',
  style: {stretch: 'horizontal', color: 'red'},
  onClick: function() {
    var tiles = parseTiles();
    if (!tiles || tiles.length === 0) {
      statusLabel.setValue('Enter tiles or discover them first.');
      statusLabel.style().set('color', 'red');
      return;
    }
    if (!drawnGeometry) {
      statusLabel.setValue('Draw a rectangle on the map first.');
      statusLabel.style().set('color', 'red');
      return;
    }

    var year = yearSelect.getValue();
    var sm = startMonthSelect.getValue();
    var em = endMonthSelect.getValue();
    var maxCloud = cloudSlider.getValue();
    var folder = folderInput.getValue();
    var scale = parseInt(scaleSelect.getValue());

    var collection = buildCollection(drawnGeometry, tiles, year, sm, em, maxCloud);

    collection.size().evaluate(function(count) {
      if (!count || count === 0) {
        statusLabel.setValue('No images to export. Adjust filters.');
        statusLabel.style().set('color', 'red');
        return;
      }

      batch.Download.ImageCollection.toDrive(collection, folder, {
        scale: scale
      });

      statusLabel.setValue(
        count + ' export tasks created. Open Tasks tab to run them.'
      );
      statusLabel.style().set('color', 'green');
    });
  }
});

// ─────────────────────────────────────────────────────────────
// Parse tiles from text input
// ─────────────────────────────────────────────────────────────
function parseTiles() {
  var raw = tileInput.getValue();
  if (!raw || raw.trim() === '') return [];
  return raw.split(',').map(function(t) {
    return t.trim();
  }).filter(function(t) {
    return t.length > 0;
  });
}

// ─────────────────────────────────────────────────────────────
// Drawing tools setup
// ─────────────────────────────────────────────────────────────
var drawingTools = Map.drawingTools();
drawingTools.setShown(true);
drawingTools.setDrawModes(['rectangle']);
drawingTools.setLinked(false);

// Clear any previous geometry layers
while (drawingTools.layers().length() > 0) {
  drawingTools.layers().remove(drawingTools.layers().get(0));
}

drawingTools.addLayer([], 'ROI', {color: 'blue'});

drawingTools.onDraw(function(geometry) {
  drawnGeometry = geometry;
  statusLabel.setValue('ROI drawn. Discover tiles or enter them manually.');
  statusLabel.style().set('color', 'green');
});

drawingTools.onEdit(function(geometry) {
  drawnGeometry = drawingTools.layers().get(0).toGeometry();
  statusLabel.setValue('ROI updated.');
  statusLabel.style().set('color', 'green');
});

var drawLabel = ui.Label({
  value: 'Step 1. Draw a rectangle on the map for your ROI.',
  style: {fontWeight: 'bold', fontSize: '13px', margin: '4px 0'}
});

// ─────────────────────────────────────────────────────────────
// Assemble the panel
// ─────────────────────────────────────────────────────────────
panel.add(titleLabel);
panel.add(descLabel);
panel.add(ui.Panel([drawLabel], null, {margin: '0 0 8px 0'}));
panel.add(yearLabel);
panel.add(yearSelect);
panel.add(startMonthLabel);
panel.add(startMonthSelect);
panel.add(endMonthLabel);
panel.add(endMonthSelect);
panel.add(cloudLabel);
panel.add(cloudSlider);
panel.add(tileLabel);
panel.add(tileInput);
panel.add(discoverButton);
panel.add(ui.Panel([], null, {height: '6px'})); // spacer
panel.add(folderLabel);
panel.add(folderInput);
panel.add(scaleLabel);
panel.add(scaleSelect);
panel.add(ui.Panel([], null, {height: '6px'})); // spacer
panel.add(previewButton);
panel.add(exportButton);
panel.add(statusLabel);

ui.root.insert(0, panel);

// ─────────────────────────────────────────────────────────────
// Default map view
// ─────────────────────────────────────────────────────────────
Map.setCenter(90.0, 23.5, 6);
Map.setOptions('SATELLITE');
