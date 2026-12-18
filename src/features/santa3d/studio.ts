import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface StudioOptions {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  width: number;
  height: number;
  pixelRatio?: number;
  /** Soft shadows cost memory and time; phones use a smaller map. */
  shadowMapSize?: number;
  /** Warm light from low on the left, like a fireplace. Colour and strength come from the background. */
  accent?: { color: string; intensity: number };
}

export interface Studio {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  key: DirectionalLight;
  render(): void;
  resize(w: number, h: number): void;
  dispose(): void;
}

/** Cinematic three-point lighting with a soft environment, a shadow-catching floor and filmic tone mapping. */
export function createStudio(o: StudioOptions): Studio {
  const renderer = new WebGLRenderer({
    canvas: o.canvas as HTMLCanvasElement,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(o.pixelRatio ?? 1);
  renderer.setSize(o.width, o.height, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(new Color("#000000"), 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envTex = pmrem.fromScene(envScene, 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.32;
  envScene.dispose();

  // warm key from the front left and above: shapes the face and casts the main shadows
  const key = new DirectionalLight(0xffdfbd, 3.0);
  key.position.set(2.2, 2.6, 3.6);
  key.target.position.set(0, 1.0, 0);
  key.castShadow = true;
  const sm = o.shadowMapSize ?? 2048;
  key.shadow.mapSize.set(sm, sm);
  const cam = key.shadow.camera;
  cam.left = -1.1;
  cam.right = 1.1;
  cam.top = 1.4;
  cam.bottom = -1.0;
  cam.near = 1;
  cam.far = 9;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 3;
  scene.add(key, key.target);

  // cool fill from the right keeps shadows from going black
  const fill = new DirectionalLight(0xbfd0ff, 1.25);
  fill.position.set(-2.6, 1.4, 2.4);
  scene.add(fill);

  // two rim lights from behind separate Santa from the background and light the edge of the fur
  const rimA = new DirectionalLight(0xfff1e0, 2.6);
  rimA.position.set(-1.8, 2.8, -2.8);
  scene.add(rimA);
  const rimB = new DirectionalLight(0x9fe9d0, 1.2);
  rimB.position.set(2.4, 2.0, -2.2);
  scene.add(rimB);

  scene.add(new HemisphereLight(0xffeedd, 0x4a2418, 0.7));
  scene.add(new AmbientLight(0xffffff, 0.04));

  if (o.accent) {
    const glow = new PointLight(new Color(o.accent.color), o.accent.intensity, 5, 2);
    glow.position.set(-1.3, 0.55, 1.2);
    scene.add(glow);
  }

  // shadow catcher: invisible floor that only shows Santa's shadow, so the 2D background shows through
  const floor = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ opacity: 0.38 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new PerspectiveCamera(26, o.width / o.height, 0.1, 40);
  camera.position.set(0, 1.15, 6.4);
  camera.lookAt(0, 0.95, 0);

  return {
    renderer,
    scene,
    camera,
    key,
    render: () => renderer.render(scene, camera),
    resize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    dispose() {
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
