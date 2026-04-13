/**
 * Sentinel-2 Tile Downloader (Code Editor Version)
 * 
 * Non-interactive version for use in GEE Code Editor.
 * Edit the configuration section below and run.
 * 
 * Requires: users/fitoprincipe/geetools:batch
 */

var batch = require('users/fitoprincipe/geetools:batch');

// ═══════════════════════════════════════════════════════════
// CONFIGURATION (edit these values)
// ═══════════════════════════════════════════════════════════
var CONFIG = {
  year: 2023,
  startMonth: 1,
  endMonth: 12,
  maxCloudPercent: 100,
  tiles: ['46QCM'],
  exportFolder: 'Sentinel2_Export',
  exportScale: 10,
  bands: ['B2', 'B3', 'B4', 'B8']
};

// Replace this with your own geometry or asset
var roi = ee.Geometry.Rectangle([89.5, 23.0, 91.0, 24.0]);

// ═══════════════════════════════════════════════════════════
// PROCESSING (no edits needed below)
// ═══════════════════════════════════════════════════════════

function pad(num) {
  return (num < 10) ? '0' + num : '' + num;
}

var startDate = CONFIG.year + '-' + pad(CONFIG.startMonth) + '-01';
var endDate = ee.Date(CONFIG.year + '-' + pad(CONFIG.endMonth) + '-01')
              .advance(1, 'month').format('YYYY-MM-dd');

var baseCollection = ee.ImageCollection('COPERNICUS/S2_SR')
  .filterDate(startDate, endDate)
  .filterBounds(roi)
  .filter(ee.Filter.lte('CLOUDY_PIXEL_PERCENTAGE', CONFIG.maxCloudPercent))
  .select(CONFIG.bands);

// Build months array
var months = [];
for (var m = CONFIG.startMonth; m <= CONFIG.endMonth; m++) {
  months.push(m);
}

// Build image list per tile and bi-monthly period
var imageList = [];

CONFIG.tiles.forEach(function(tile) {
  var tileFilter = ee.Filter.eq('MGRS_TILE', tile);

  months.forEach(function(month) {
    var firstHalf = baseCollection
      .filter(ee.Filter.calendarRange(month, month, 'month'))
      .filter(ee.Filter.calendarRange(1, 15, 'day_of_month'))
      .filter(tileFilter)
      .sort('CLOUDY_PIXEL_PERCENTAGE', true);

    var secondHalf = baseCollection
      .filter(ee.Filter.calendarRange(month, month, 'month'))
      .filter(ee.Filter.calendarRange(16, 31, 'day_of_month'))
      .filter(tileFilter)
      .sort('CLOUDY_PIXEL_PERCENTAGE', true);

    imageList.push(
      ee.Algorithms.If(firstHalf.size().gt(0), firstHalf.first(), null)
    );
    imageList.push(
      ee.Algorithms.If(secondHalf.size().gt(0), secondHalf.first(), null)
    );
  });
});

var monthlyImages = ee.ImageCollection.fromImages(imageList)
  .filter(ee.Filter.notNull(['system:time_start']));

// Print summary
print('Total images to export', monthlyImages.size());
print('Image collection', monthlyImages);

// Preview on map
var visParams = {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000};
Map.addLayer(monthlyImages.median(), visParams, 'Median Preview');
Map.centerObject(roi, 8);

// Export to Drive
batch.Download.ImageCollection.toDrive(monthlyImages, CONFIG.exportFolder, {
  scale: CONFIG.exportScale
});
