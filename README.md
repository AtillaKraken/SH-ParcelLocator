# SH-ParcelLocator

This template should help get you started developing with Vue 3 in Vite.

## CARTO© API Key Setup
Per default, the project utilizes the GIS Raster Data from CARTO, containing both, a light as well as a dark themed mode map variant. However, an API Key is required to load valid data, said API Key can be requested [>here<](https://carto.com/basemaps/apikey/). 

**NOTE: In case you're a Reviewer/Lecturer, you can simply utilize the API Key provided by me**

### Setup the API Key via Environment Variable
In the repository's root, create a new file `.env.local` and include the following line: 

``VITE_CARTO_API_KEY= {your carto api key}``

Gets utilized by [ParcelMap.vue](https://github.com/AtillaKraken/SH-ParcelLocator/blob/daa85042c869d73de4d83f07376861f6866c7b8b/src/components/ParcelMap.vue#L89)

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```
