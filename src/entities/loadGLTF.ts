import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'

// enable3d enables the *global* THREE.Cache (see ThreeGraphics), so FileLoader caches
// each model's ArrayBuffer under its URL. enable3d's own `scene.load.gltf(url)` then does
// `url = THREE.Cache.get(url) ?? url`, handing that cached ArrayBuffer back to GLTFLoader
// as if it were a URL. The first load works; the second load of the same model throws
// "url.lastIndexOf is not a function". Load the GLTF ourselves to avoid that path.
const gltfLoader = new GLTFLoader()

export function loadGLTF(path: string): Promise<GLTF> {
  return gltfLoader.loadAsync(path)
}
