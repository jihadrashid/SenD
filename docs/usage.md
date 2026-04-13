# Usage Guide

## Quick Start

1. Open GEE Code Editor
2. Paste `app.js` into a new script
3. Click Run
4. A side panel will appear on the left

## Drawing Your Region of Interest

Use the rectangle drawing tool on the map. Click and drag to define your area. You can resize or redraw after placing it. The status label will confirm when the ROI is set.

## Auto-discovering Tiles

Click "Discover Tiles in ROI" after drawing. The tool queries the Sentinel-2 collection for your date range. All unique MGRS tile IDs within the ROI are returned. They auto-populate the tile input field.

## Manual Tile Entry

If you already know your tile IDs, type them directly. Separate multiple tiles with commas. Example format is 46QCM, 46QBK, 46QDL.

## Understanding the Cloud Threshold

The slider filters images before selection. A value of 100 means no filtering. A value of 20 means only images with less than 20% cloud cover. Lower thresholds may result in missing half-months. The preview step will tell you how many images were found.

## Previewing Results

Click "Preview on Map" to see a median composite. This uses all selected images clipped to your ROI. It helps verify coverage before committing to export. The preview uses a true-color RGB visualization (B4, B3, B2).

## Exporting

Click "Export to Google Drive" to create tasks. Open the Tasks tab in the Code Editor. Each image becomes one export task. You must click Run on each task manually.

## Naming Convention

Exported files follow the original Sentinel-2 product ID. The `period` property on each image stores the tile and period info. Format is TILE_MXX_HY where XX is month and Y is half (1 or 2).

## Troubleshooting

### "No tiles found"
- Check that your date range has data
- Zoom in to verify your ROI covers land
- Sentinel-2 coverage starts from 2017

### "No images found"
- Relax the cloud cover threshold
- Expand the month range
- Check if the tile ID is correct

### Export tasks fail
- Verify you have Google Drive storage available
- Check the error message in the Tasks tab
- Try exporting with a larger scale (e.g., 20m instead of 10m)
