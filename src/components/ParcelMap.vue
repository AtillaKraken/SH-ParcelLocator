<!-- src/components/ParcelMap.vue -->
<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import Map from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import OSM from 'ol/source/OSM'
import VectorSource from 'ol/source/Vector'
import { fromLonLat } from 'ol/proj'
import 'ol/ol.css'
import { Stroke, Fill, Style } from 'ol/style'
import { all as allStrategy, bbox as bboxStrategy } from 'ol/loadingstrategy'
import { GeoJSON, WFS } from 'ol/format'
import GML32 from 'ol/format/GML32'
import Feature from 'ol/Feature'
import { equalTo } from 'ol/format/filter'
import Overlay from 'ol/Overlay'
import { getCenter } from 'ol/extent'
import type { Coordinate } from 'ol/coordinate'
import ParcelSearchBar from './ParcelSearchBar.vue'
import ParcelPopUpDetails from './ParcelPopUpDetails.vue'
import XYZ from 'ol/source/XYZ'
import { useUserSettingsStore } from '@/stores/userSettings'
import MapZoomIndicator from '@/components/MapZoomIndicator.vue'

const userSettings = useUserSettingsStore()

// SPACIAL DATA SOURCE ATTRIBUTIONS:
const alkisAttribution =
  '© GeoBasis-DE/LVermGeo SH/' +
  '<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>'

const bkgAttribution =
  '© BKG (2026) ' +
  '<a href="https://www.govdata.de/dl-de/by-2-0" target="_blank" rel="noopener noreferrer">dl-de/by-2-0</a>' +
  ', <a href="https://sg.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf" target="_blank" rel="noopener noreferrer">Datenquellen</a>'

const mapContainer = ref<HTMLElement | null>(null)
let mapInstance: Map | null = null

interface AddressSuggestion {
  label: string
  lon: number
  lat: number
}

const popupElement = ref<HTMLElement | null>(null)
let popupOverlay: Overlay | null = null
let selectionVersion = 0

let parcelVectorSource: VectorSource
const searchQuery = ref('')
const searchMode = ref<'identifier' | 'address'>('identifier')
const searchStatus = ref('')
const selectedParcelProps = ref<Record<string, unknown> | null>(null)

const MIN_PARCEL_ZOOM = 14

// ZOOM LEVEL TRACKING (UPDATED HERE, THE GETS PASSED TO THE COMPONENT)
const currentZoom = ref(0)
let stopZoomTracking: (() => void) | undefined

const PARCEL_IDENTIFIER_PROPERTY = 'ave:flstkennz'

const highlightSource = new VectorSource({
  attributions: alkisAttribution,
})

const highlightLayer = new VectorLayer({
  source: highlightSource,
})

const gmlFormat = new GML32({
  featureNS: 'http://repository.gdi-de.org/schemas/adv/produkt/alkis-vereinfacht/2.0',
  featureType: 'Flurstueck',
})

const wfsFormat = new WFS({
  version: '2.0.0',
  gmlFormat,
})

const isSearching = ref(false)
let searchController: AbortController | null = null

// USE DEFAULT OSM AS FALLBACK IF API-KEY FOR CARTO DOES NOT EXIST OR CARTO IS UNAVAILABLE
const osmSource = new OSM()
const cartoApiKey = import.meta.env.VITE_CARTO_API_KEY?.trim() || ''
const cartoUnavailable = ref(!cartoApiKey)

const cartoAttributions = [
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
  '© <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
]

function createCartoSource(style: 'voyager' | 'dark_all'): XYZ | null {
  if (!cartoApiKey) return null

  const path = style === 'voyager' ? 'rastertiles/voyager' : 'dark_all'

  return new XYZ({
    url: `https://basemaps.cartocdn.com/${path}/{z}/{x}/{y}.png?key=${encodeURIComponent(cartoApiKey)}`,
    maxZoom: 18,
    attributions: cartoAttributions,
    attributionsCollapsible: false,
  })
}

const lightSource = createCartoSource('voyager')
const darkSource = createCartoSource('dark_all')

const baseLayer = new TileLayer({
  source: osmSource,
})

function updateBaseLayer() {
  const cartoSource = userSettings.isDarkMode ? darkSource : lightSource

  baseLayer.setSource(cartoUnavailable.value || !cartoSource ? osmSource : cartoSource)
}

function handleCartoError(source: XYZ) {
  // do not transmit error of previously active Source:
  if (baseLayer.getSource() !== source || cartoUnavailable.value) return

  console.warn('CARTO tiles could not be loaded; using OpenStreetMap instead.')
  cartoUnavailable.value = true
  updateBaseLayer()
}

lightSource?.on('tileloaderror', () => handleCartoError(lightSource))
darkSource?.on('tileloaderror', () => handleCartoError(darkSource))

watch(() => userSettings.isDarkMode, updateBaseLayer)

updateBaseLayer()

onMounted(() => {
  if (!mapContainer.value) {
    return
  }

  // MASTER PARCEL-MAP PROCESSING:
  const parcelMapView = new View({
    center: fromLonLat([10.1228, 54.2233]), // SH centrally displayed in MapView
    zoom: 8.1,
  })

  const updateZoom = () => {
    const zoom = parcelMapView.getZoom()
    if (zoom !== undefined) currentZoom.value = zoom
  }

  updateZoom()
  parcelMapView.on('change:resolution', updateZoom)
  stopZoomTracking = () => parcelMapView.un('change:resolution', updateZoom)

  // MY PARCEL LAYER (WFS ave:Flurstueck):
  parcelVectorSource = new VectorSource({
    attributions: alkisAttribution,
    strategy: bboxStrategy,
    loader: (extent, _resolution, projection, success, failure) => {
      if (
        parcelMapView.getZoom() !== undefined &&
        (parcelMapView.getZoom() ?? 0) <= MIN_PARCEL_ZOOM
      ) {
        success?.([])
        return
      }

      const [minX, minY, maxX, maxY] = extent
      const url =
        '/gdi-sh-alkis/WFS_SH_ALKIS_VWG_OpenGBD' +
        '?service=WFS&version=2.0.0&request=GetFeature' +
        '&typeNames=ave:Flurstueck' +
        '&srsName=urn:ogc:def:crs:EPSG::3857' +
        `&bbox=${minX},${minY},${maxX},${maxY},urn:ogc:def:crs:EPSG::3857`

      fetch(url)
        .then(readWfsResponse)
        .then((document) => {
          const features: Feature[] = wfsFormat.readFeatures(document, {
            dataProjection: 'EPSG:3857',
            featureProjection: projection,
          })

          parcelVectorSource.addFeatures(features)
          success?.(features)
        })
        .catch((err) => {
          console.error('Parcel WFS err:', err)
          parcelVectorSource.removeLoadedExtent(extent)
          failure?.()
        })
    },
  })

  const parcelLayer = new VectorLayer({
    source: parcelVectorSource,
    minZoom: MIN_PARCEL_ZOOM,
  })

  // SCHLESWIG HOLSTEIN BORDER PROCESSING:
  const wfsSource = new VectorSource({
    attributions: bkgAttribution,
    format: new GeoJSON({
      dataProjection: 'EPSG:3857',
      featureProjection: 'EPSG:3857',
    }),
    strategy: allStrategy,
    url:
      '/bkg-wfs/wfs_vg250' +
      '?service=WFS&version=2.0.0&request=GetFeature' +
      '&typeNames=vg250:vg250_lan' +
      '&srsName=EPSG:3857' +
      '&outputFormat=application/json' +
      "&cql_filter=sn_l='01'",
  })

  const schleswigHolsteinLayer = new VectorLayer({
    // outline Bundesland #1
    source: wfsSource,
  })

  // MAP FINALIZED
  mapInstance = new Map({
    target: mapContainer.value,
    layers: [baseLayer, schleswigHolsteinLayer, parcelLayer, highlightLayer],
    view: parcelMapView,
  })

  popupElement.value = document.createElement('div')

  popupOverlay = new Overlay({
    element: popupElement.value,
    positioning: 'center-left',
    offset: [15, 0],
    stopEvent: true,
    autoPan: {
      margin: 20,
      animation: { duration: 200 },
    },
  })

  mapInstance.addOverlay(popupOverlay)

  mapInstance.on('singleclick', (evt) => {
    const clickedFeature = mapInstance?.forEachFeatureAtPixel(
      evt.pixel,
      (feat) => feat as Feature,
      {
        layerFilter: (layer) => layer === parcelLayer || layer === highlightLayer,
      },
    )

    if (!clickedFeature) {
      closeParcelPopup()
      return
    }

    void selectParcel(clickedFeature, evt.coordinate)
  })

  // MAP STYLING CONSIDERING USER SETTINGS (DARK MODE & HIGH CONTRAST)
  function updateLayerStyles() {
    const dark = userSettings.isDarkMode
    const highContrast = userSettings.highContrast

    if (highContrast) {
      // doubled high-contrast stroke
      const haloColor = dark ? '#000000' : '#ffffff'
      const lineColor = dark ? '#ffffff' : '#000000'

      parcelLayer.setStyle([
        new Style({
          stroke: new Stroke({ color: haloColor, width: 3.5 }),
          fill: new Fill({
            color: dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.10)',
          }),
          zIndex: 1,
        }),
        new Style({
          stroke: new Stroke({ color: lineColor, width: 1.5 }),
          zIndex: 2,
        }),
      ])

      schleswigHolsteinLayer.setStyle([
        new Style({
          stroke: new Stroke({
            color: haloColor,
            width: 4.5,
            lineDash: [8, 4],
          }),
          zIndex: 1,
        }),
        new Style({
          stroke: new Stroke({
            color: lineColor,
            width: 2.5,
            lineDash: [8, 4],
          }),
          zIndex: 2,
        }),
      ])

      highlightLayer.setStyle([
        new Style({
          stroke: new Stroke({ color: '#000000', width: 5 }),
          fill: new Fill({ color: 'rgba(255, 255, 0, 0.35)' }),
          zIndex: 1,
        }),
        new Style({
          stroke: new Stroke({ color: '#ffff00', width: 3 }),
          zIndex: 2,
        }),
      ])

      return
    }

    // STYLING FOR DEFAULT CONTRAST (COLORWISE LEANING TOWARDS THE ©CARTO VOYAGER/DARK_ALL BASEMAPS / LESS VISUALLY BUSY, LESS VISUAL FRICTION)
    parcelLayer.setStyle(
      new Style({
        stroke: new Stroke({
          color: dark ? 'rgba(182, 182, 182, 0.1)' : 'rgba(64, 92, 120, 0.15)',
          width: 2,
        }),
        fill: new Fill({
          color: dark ? 'rgb(128 128 128 / 0.08)' : 'rgba(29, 78, 216, 0.03)',
        }),
      }),
    )

    schleswigHolsteinLayer.setStyle(
      new Style({
        stroke: new Stroke({
          color: dark ? 'rgba(255, 233, 165, 0.35)' : 'rgba(64, 92, 120, 0.35)',
          width: 3.5,
          lineDash: [8, 4],
        }),
      }),
    )

    highlightLayer.setStyle(
      new Style({
        stroke: new Stroke({ color: '#fbdb98', width: 4 }),
        fill: new Fill({
          color: dark ? 'rgba(255, 233, 165, 0.1)' : 'rgba(251, 219, 152, 0.4)',
        }),
      }),
    )
  }

  watch(() => [userSettings.isDarkMode, userSettings.highContrast], updateLayerStyles, {
    immediate: true,
  })
})

function closeParcelPopup() {
  selectionVersion++
  popupOverlay?.setPosition(undefined)
  highlightSource.clear()
  selectedParcelProps.value = null
}

async function selectParcel(feature: Feature, coordinate: Coordinate) {
  const version = ++selectionVersion

  highlightSource.clear()

  if (feature.getGeometry()) {
    highlightSource.addFeature(feature.clone())
  }

  const props = { ...feature.getProperties() }
  delete props[feature.getGeometryName()]
  selectedParcelProps.value = props

  // only after rendering, ol knows the popup dimensions for autoPan
  await nextTick()

  if (version === selectionVersion && mapInstance) {
    popupOverlay?.setPosition(coordinate)
  }
}

// since there are multipel wfs reqs, this helper func briefly checks/outputs the response for
// errors and returns the parsed XML document
async function readWfsResponse(response: Response): Promise<Document> {
  if (!response.ok) {
    throw new Error(`WFS request failed: HTTP ${response.status}`)
  }

  const xmlText = await response.text()
  const document = new DOMParser().parseFromString(xmlText, 'application/xml')

  if (document.getElementsByTagName('parsererror').length > 0) {
    throw new Error('The WFS did not return valid XML.')
  }

  const exception =
    document.getElementsByTagNameNS('*', 'ExceptionText')[0] ??
    document.getElementsByTagNameNS('*', 'ServiceException')[0]

  if (exception) {
    throw new Error(exception.textContent?.trim() || 'Unexpected WFS exception.')
  }

  if (document.documentElement.localName !== 'FeatureCollection') {
    throw new Error('Unexpected response from WFS service.')
  }

  return document
}

async function zoomToParcel() {
  if (isSearching.value) return

  const term = searchQuery.value.trim()

  if (searchMode.value === 'address') {
    searchStatus.value = 'Please select an address suggestion from the list'
    return
  }

  if (!term) {
    searchStatus.value = 'Please enter a full Parcel Identifier'
    return
  }

  const map = mapInstance
  if (!map) {
    searchStatus.value = 'The map is not ready yet'
    return
  }

  const controller = new AbortController()
  searchController = controller
  isSearching.value = true
  searchStatus.value = 'Looking for submitted Parcel in Schleswig-Holstein …'

  try {
    const request = wfsFormat.writeGetFeature({
      featureNS: 'http://repository.gdi-de.org/schemas/adv/produkt/alkis-vereinfacht/2.0',
      featurePrefix: 'ave',
      featureTypes: ['Flurstueck'],
      srsName: 'urn:ogc:def:crs:EPSG::3857',
      count: 2,
      filter: equalTo(PARCEL_IDENTIFIER_PROPERTY, term),
    })

    const response = await fetch('/gdi-sh-alkis/WFS_SH_ALKIS_VWG_OpenGBD', {
      method: 'POST',
      headers: { 'Content-Type': 'application/xml' },
      body: new XMLSerializer().serializeToString(request),
      signal: controller.signal,
    })

    const document = await readWfsResponse(response)

    const features = wfsFormat.readFeatures(document, {
      dataProjection: 'EPSG:3857',
      featureProjection: map.getView().getProjection(),
    })

    if (mapInstance !== map || controller.signal.aborted) return

    if (features.length === 0) {
      searchStatus.value = 'No Parcel found by given identifier.'
      return
    }

    if (features.length > 1) {
      searchStatus.value = 'Multiple parcels found. Please use a unique identifier.'
      return
    }

    const feature = features[0]
    const geometry = feature?.getGeometry()

    if (!feature || !geometry) {
      throw new Error('Given parcel has no geometry available')
    }

    map.getView().fit(geometry.getExtent(), {
      padding: [40, 40, 40, 40],
      maxZoom: 18,
    })

    // render new map-pos before the Popup triggers autoPan() to
    map.renderSync()

    await selectParcel(feature, getCenter(geometry.getExtent()))

    searchStatus.value = ''
  } catch (error) {
    if (!controller.signal.aborted) {
      console.error('Parcel Search failed:', error)
      searchStatus.value =
        error instanceof Error
          ? `Parcel Search failed with exception: ${error.message}`
          : 'Parcel Search failed'
    }
  } finally {
    if (searchController === controller) {
      searchController = null
      isSearching.value = false
    }
  }
}

async function zoomToAddress(suggestion: AddressSuggestion) {
  const map = mapInstance
  if (!map || isSearching.value) return

  const controller = new AbortController()
  searchController = controller
  isSearching.value = true
  searchStatus.value = `Searching Parcel for: "${suggestion.label}"`

  try {
    const coordinate = fromLonLat([suggestion.lon, suggestion.lat], map.getView().getProjection())
    const [x, y]: Coordinate | [number, number] = coordinate
    const radius = 30

    const url =
      '/gdi-sh-alkis/WFS_SH_ALKIS_VWG_OpenGBD' +
      '?service=WFS&version=2.0.0&request=GetFeature' +
      '&typeNames=ave:Flurstueck' +
      '&srsName=urn:ogc:def:crs:EPSG::3857' +
      `&bbox=${x - radius},${y - radius},${x + radius},${y + radius},urn:ogc:def:crs:EPSG::3857`

    const response = await fetch(url, { signal: controller.signal })
    const document = await readWfsResponse(response)
    const features = wfsFormat.readFeatures(document, {
      dataProjection: 'EPSG:3857',
      featureProjection: map.getView().getProjection(),
    })

    if (mapInstance !== map || controller.signal.aborted) return

    const parcel = features.find((feature) =>
      feature.getGeometry()?.intersectsCoordinate(coordinate),
    )

    if (!parcel) {
      searchStatus.value = 'Address found, yet there is no parcel data available'
      return
    }

    const geometry = parcel.getGeometry()
    if (!geometry) {
      throw new Error('Found parcel provided no geometry')
    }

    map.getView().fit(geometry.getExtent(), {
      padding: [40, 40, 40, 40],
      maxZoom: 18,
    })

    map.renderSync()
    await selectParcel(parcel, coordinate)
    searchStatus.value = ''
  } catch (error) {
    if (!controller.signal.aborted) {
      console.error('Address search failed:', error)
      searchStatus.value =
        error instanceof Error ? `Address search failed: ${error.message}` : 'Address search failed'
    }
  } finally {
    if (searchController === controller) {
      searchController = null
      isSearching.value = false
    }
  }
}

onUnmounted(() => {
  searchController?.abort()
  stopZoomTracking?.()

  if (mapInstance) {
    mapInstance.setTarget(undefined)
    mapInstance = null
  }
})
</script>

<template>
  <div class="parcel-locator position-relative">
    <div
      ref="mapContainer"
      tabindex="0"
      class="map-viewport border rounded shadow-sm"
      role="region"
      aria-label="Schleswig Holstein parcel map"
    />
    <div class="search-overlay card shadow">
      <div class="card-body p-2">
        <ParcelSearchBar
          v-model="searchQuery"
          v-model:mode="searchMode"
          :is-searching="isSearching"
          :status="searchStatus"
          @search="zoomToParcel"
          @select-address="zoomToAddress"
        />
      </div>
    </div>
    <div v-if="cartoUnavailable" class="alert alert-warning small carto-warning" role="status">
      CARTO is either not rightfully configured or unavailable at the moment. Open Street Map gets
      displayed as Fallback
    </div>
    <MapZoomIndicator :zoom="currentZoom" :parcel-zoom="MIN_PARCEL_ZOOM" />

    <Teleport v-if="popupElement" :to="popupElement">
      <ParcelPopUpDetails
        v-if="selectedParcelProps"
        :properties="selectedParcelProps"
        @close="closeParcelPopup"
      />
    </Teleport>
  </div>
</template>

<style scoped>
.map-viewport {
  width: 100%;
  height: 80vh;
  min-height: 500px;
}

.search-overlay {
  position: absolute;
  z-index: 2;
  top: 0.75rem;
  right: 0.75rem;
  width: min(30rem, calc(100% - 5rem));
}

.carto-warning {
  position: absolute;
  z-index: 3;
  bottom: 5rem;
  left: 0.75rem;
  max-width: min(28rem, calc(100% - 1.5rem));
}
</style>
