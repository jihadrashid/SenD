var batch = require('users/fitoprincipe/geetools:batch');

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

var roi = ee.Geometry.Rectangle([89.5, 23.0, 91.0, 24.0]);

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

var months = [];
for (var m = CONFIG.startMonth; m <= CONFIG.endMonth; m++) {
  months.push(m);
}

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

    // give each picked image a clean unique system:index
    var firstName = tile + '_' + CONFIG.year + '_M' + pad(month) + '_H1';
    var secondName = tile + '_' + CONFIG.year + '_M' + pad(month) + '_H2';

    imageList.push(
      ee.Algorithms.If(
        firstHalf.size().gt(0),
        firstHalf.first().set('system:index', firstName),
        null
      )
    );
    imageList.push(
      ee.Algorithms.If(
        secondHalf.size().gt(0),
        secondHalf.first().set('system:index', secondName),
        null
      )
    );
  });
});

var monthlyImages = ee.ImageCollection.fromImages(imageList)
  .filter(ee.Filter.notNull(['system:time_start']));

print('Total images to export', monthlyImages.size());
print('Image collection', monthlyImages);

// PREVIEW FIX, show each image separately instead of median
var visParams = {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000};
Map.centerObject(roi, 8);

// option A, show only the first scene
Map.addLayer(ee.Image(monthlyImages.first()), visParams, 'First scene preview');

// option B, mosaic instead of median, keeps real pixel values
Map.addLayer(monthlyImages.mosaic(), visParams, 'Mosaic preview', false);

// option C, add every image as its own toggleable layer
var idList = monthlyImages.aggregate_array('system:index');
idList.evaluate(function(ids) {
  ids.forEach(function(id) {
    var img = ee.Image(monthlyImages.filter(ee.Filter.eq('system:index', id)).first());
    Map.addLayer(img, visParams, id, false);
  });
});

// EXPORT FIX, give batch a name pattern and clip to roi
batch.Download.ImageCollection.toDrive(monthlyImages, CONFIG.exportFolder, {
  scale: CONFIG.exportScale,
  region: roi,
  type: 'float',
  name: '{system_index}',
  maxPixels: 1e13
});
