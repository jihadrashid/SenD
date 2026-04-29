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

    var firstName = tile + '_' + CONFIG.year + '_M' + pad(month) + '_H1';
    var secondName = tile + '_' + CONFIG.year + '_M' + pad(month) + '_H2';

    imageList.push(
      ee.Algorithms.If(
        firstHalf.size().gt(0),
        firstHalf.first().set('export_name', firstName),
        null
      )
    );
    imageList.push(
      ee.Algorithms.If(
        secondHalf.size().gt(0),
        secondHalf.first().set('export_name', secondName),
        null
      )
    );
  });
});

var monthlyImages = ee.ImageCollection.fromImages(imageList)
  .filter(ee.Filter.notNull(['system:time_start']));

print('Total images', monthlyImages.size());
print('Collection', monthlyImages);

// preview, show first scene only, not median
var visParams = {bands: ['B4', 'B3', 'B2'], min: 0, max: 3000};
Map.centerObject(roi, 8);
Map.addLayer(ee.Image(monthlyImages.first()), visParams, 'First scene');

// pull metadata to client side, then create one Export task per image
var nameList = monthlyImages.aggregate_array('export_name');
var idList = monthlyImages.aggregate_array('system:index');

ee.List([nameList, idList]).evaluate(function(arrays) {
  var names = arrays[0];
  var ids = arrays[1];

  print('Creating ' + names.length + ' export tasks. Open Tasks tab to run them.');

  for (var i = 0; i < names.length; i++) {
    var img = ee.Image(monthlyImages.filter(
      ee.Filter.eq('system:index', ids[i])
    ).first());

    Export.image.toDrive({
      image: img,
      description: names[i],
      folder: CONFIG.exportFolder,
      fileNamePrefix: names[i],
      region: roi,
      scale: CONFIG.exportScale,
      maxPixels: 1e13,
      crs: 'EPSG:4326'
    });
  }
});
