# Polygon clipping with OpenLayers and polygon-clipping

This example demonstrates how polygons can be clipped by a linestring.

To get started, run the following (requires Node 14+):

    git clone https://github.com/ahocevar/polygon-clipping.git

Then change into your new `polygon-clipping` directory and start a development server (available at http://localhost:5173):

    cd polygon-clipping
    npm start

You can modify the linestring, perform clipping, and save the clipped polygon as GeoJSON on your local machine, reset the demo and start over.

![Polygon clipping demo](./polygon-clipping.gif)

To generate a build ready for production:

    npm run build

Then deploy the contents of the `dist` directory to your server.
