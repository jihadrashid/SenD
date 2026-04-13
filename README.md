# Sentinel-2 Tile Downloader

Interactive Google Earth Engine App for downloading least-cloudy Sentinel-2 Surface Reflectance imagery. Images are selected per MGRS tile and bi-monthly period, then exported to Google Drive.

## What It Does

- Filters Sentinel-2 SR collection by year, month range, and cloud cover
- Splits each month into two halves (days 1-15 and 16-31)
- Picks the least-cloudy image per tile per half-month
- Exports selected bands (B2, B3, B4, B8) at 10m resolution
- Handles empty collections gracefully without failing

## Two Versions

### `scripts/app.js` (Recommended)

Full interactive GEE App with UI panel. Features include

- Draw rectangle on map to define ROI
- Auto-discover MGRS tiles within your ROI
- Select year, start month, end month
- Adjustable cloud cover threshold
- Configurable export folder name and scale
- Map preview before exporting

### `scripts/main.js`

Non-interactive Code Editor version. Edit the CONFIG object at the top and run. Suitable for batch processing with known parameters.

## Setup

1. Open [Google Earth Engine Code Editor](https://code.earthengine.google.com/)
2. Create a new script
3. Paste the contents of `scripts/app.js`
4. Click Run
5. Draw a rectangle on the map
6. Configure parameters in the left panel
7. Click "Discover Tiles in ROI" or enter tiles manually
8. Click "Preview on Map" to verify
9. Click "Export to Google Drive"
10. Open the Tasks tab and run each export task

## Publishing as a GEE App

1. Save the script in your GEE repository
2. Click the dropdown arrow next to the Run button
3. Select "Manage Apps"
4. Click "New App"
5. Choose the saved script and set permissions
6. Share the generated URL with your team

## Dependencies

- [geetools batch module](https://github.com/fitoprincipe/geetools-code-editor) by Rodrigo Principe

```javascript
var batch = require('users/fitoprincipe/geetools:batch');
```

## Exported Bands

| Band | Wavelength | Description |
|------|-----------|-------------|
| B2   | 490 nm    | Blue        |
| B3   | 560 nm    | Green       |
| B4   | 665 nm    | Red         |
| B8   | 842 nm    | NIR         |

## Limitations

- The `batch` library creates export tasks but does not auto-run them
- You must manually confirm each task in the Tasks tab
- GEE limits concurrent exports (typically around 3000 pending tasks)
- Large areas with many tiles will generate many tasks
- The `batch` library is a community tool and not officially maintained by Google

## Possible Improvements

- Add cloud masking using the SCL band before selection
- Support Sentinel-2 TOA collection as an alternative
- Add NDVI or other index computation before export
- Add date range to exported filenames for easier identification
- Replace the batch library with native `ee.batch.Export.image.toDrive`

## License

MIT
