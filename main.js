import './style.css';
import {Feature, Map, View} from 'ol';
import VectorLayer from 'ol/layer/Vector';
import polygonClipping from 'polygon-clipping';
import VectorSource from 'ol/source/Vector';
import GeoJSON from 'ol/format/GeoJSON';
import Modify from 'ol/interaction/Modify';
import {Fill, Stroke, Style} from 'ol/style';
import {Point} from 'ol/geom';
import proj4 from 'proj4';
import {register} from 'ol/proj/proj4';

proj4.defs('EPSG:31287', 'PROJCS["MGI / Austria Lambert",GEOGCS["MGI",DATUM["Militar-Geographische_Institut",SPHEROID["Bessel 1841",6377397.155,299.1528128,AUTHORITY["EPSG","7004"]],AUTHORITY["EPSG","6312"]],PRIMEM["Greenwich",0,AUTHORITY["EPSG","8901"]],UNIT["degree",0.0174532925199433,AUTHORITY["EPSG","9122"]],AUTHORITY["EPSG","4312"]],PROJECTION["Lambert_Conformal_Conic_2SP"],PARAMETER["latitude_of_origin",47.5],PARAMETER["central_meridian",13.3333333333333],PARAMETER["standard_parallel_1",49],PARAMETER["standard_parallel_2",46],PARAMETER["false_easting",400000],PARAMETER["false_northing",400000],UNIT["metre",1,AUTHORITY["EPSG","9001"]],AXIS["Northing",NORTH],AXIS["Easting",EAST],AUTHORITY["EPSG","31287"]]');
register(proj4);

const inputSource = new VectorSource();
const inputLayer = new VectorLayer({
  background: '#000',
  source: inputSource
});

const outputSource = new VectorSource();
const outputLayer = new VectorLayer({
  source: outputSource,
  style: new Style({
    fill: new Fill({
      color: 'rgba(255, 0, 0, 0.5)'
    }),
    stroke: new Stroke({
      color: 'red',
      width: 2
    })
  })
});

const map = new Map({
  target: 'map',
  layers: [
    inputLayer,
    outputLayer
  ],
  view: new View({
    projection: 'EPSG:31287',
    center: [0, 0],
    zoom: 2
  })
});

map.addInteraction(new Modify({
  source: inputSource
}));

let data;
async function loadAndCenter() {
  const data = await fetch('data.geojson').then(res => res.json());
  inputSource.addFeatures(new GeoJSON().readFeatures(data, {featureProjection: 'EPSG:31287'}));
  map.getView().fit(inputSource.getExtent(), {padding: [50, 50, 50, 50]});
}

let vertexLayer;

function clip() {
  const data = new GeoJSON().writeFeaturesObject(inputSource.getFeatures(), {featureProjection: 'EPSG:31287'});
  const poly1 = data.features[0].geometry.coordinates;
  const poly2Coords = data.features[1].geometry.coordinates;
  const poly2 = [[
    ...poly2Coords,
    ...poly2Coords.reverse().map(c => [c[0] + 1e-13, c[1] + 1e-13])
  ]];

  const result = polygonClipping.difference(poly1, poly2);

  for (const poly of result) {
    for (let r = poly.length - 1; r >= 0; r--) {
      const ring = poly[r];
      for (let c = ring.length - 1; c >= 0; c--) {
        const point = ring[c];
        point[0] = Math.round(point[0] * 1e7) / 1e7;
        point[1] = Math.round(point[1] * 1e7) / 1e7;
        if (c < ring.length - 1 && point[0] === ring[c + 1][0] && point[1] === ring[c + 1][1]) {
          ring.splice(c, 1);
        }
      }
      if (ring.length < 4) {
        poly.splice(r, 1);
      }
    }
  }


  const resultPoly = {
    type: 'Feature',
    geometry: {
      type: 'MultiPolygon',
      coordinates: result
    }
  };

  const resultFeature = new GeoJSON().readFeature(resultPoly, {featureProjection: 'EPSG:31287'});
  // const geometry = resultFeature.getGeometry();
  // resultFeature.setGeometry(geometry.getSimplifiedGeometry(1e-13).transform('EPSG:4326', 'EPSG:31287'));


  outputSource.addFeature(resultFeature);
  inputSource.clear();

  const flatCoords = resultFeature.getGeometry().getCoordinates().flat(Infinity);
  const points = [];
  for (let i = 0; i < flatCoords.length; i += 2) {
    points.push([flatCoords[i], flatCoords[i + 1]]);
  }
  vertexLayer = new VectorLayer({
    source: new VectorSource({
      features: points.map((point, i) => {
        return new Feature({
          geometry: new Point(point),
          index: i
        });
      })
    })
  });
  map.addLayer(vertexLayer);
}

document.getElementById('clip').addEventListener('click', clip);
document.getElementById('reset').addEventListener('click', () => {
  map.removeLayer(vertexLayer);
  inputSource.clear();
  outputSource.clear();
  loadAndCenter();
});
document.getElementById('export').addEventListener('click', () => {
  const data = new GeoJSON().writeFeaturesObject(outputSource.getFeatures(), {featureProjection: 'EPSG:31287'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type: 'application/json'}));
  a.download = 'output.geojson';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

map.on('click', (evt) => {
  const features = map.getFeaturesAtPixel(evt.pixel).filter(feature => feature.getGeometry().getType() === 'Point');
  for (const feature of features) {
    console.log(feature.getGeometry().getCoordinates());
  }
});

loadAndCenter();
