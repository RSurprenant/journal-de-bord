`vendor/firebase.js` : firebase 13.5.1 (licence Apache 2.0), réduit à la connexion Google et à Firestore Lite.
Pour le refaire : `npm i firebase@13.5.1 esbuild && npx esbuild entree.js --bundle --format=esm --minify --target=es2022 --legal-comments=none --outfile=../../vendor/firebase.js`
