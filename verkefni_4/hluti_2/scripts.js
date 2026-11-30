import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  FilesetResolver,
  GestureRecognizer
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 1.5, 5);
camera.lookAt(0, 1, 0);

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2));
const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
directionalLight.position.set(2, 4, 5);
scene.add(directionalLight);

const timer = new THREE.Timer();
timer.connect(document);
let mixer;
let sanjiAction;

new GLTFLoader().load(
  "../sanji/scene.gltf",
  (gltf) => {
    scene.add(gltf.scene);
    if (gltf.animations.length === 0) {
      console.error("The Sanji model has no animation.");
      return;
    }

    mixer = new THREE.AnimationMixer(gltf.scene);
    sanjiAction = mixer.clipAction(gltf.animations[0]);
    sanjiAction.play();
    sanjiAction.paused = true;
  },
  undefined,
  (error) => console.error("Could not load the Sanji model:", error)
);

const version = "0.10.14";
const vision = await FilesetResolver.forVisionTasks(
  `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}/wasm`
);

const gestureRecognizer = await GestureRecognizer.createFromOptions(vision, {
  baseOptions: {
    modelAssetPath:
      "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task"
  },
  runningMode: "VIDEO",
  numHands: 2
});

const video = document.getElementById("webcam");
if (!(video instanceof HTMLVideoElement)) {
  throw new Error('Missing <video id="webcam"> element');
}

video.srcObject = await navigator.mediaDevices.getUserMedia({ video: true });
await video.play();

const gestureOutput = document.getElementById("gestureOutput");
if (!(gestureOutput instanceof HTMLElement)) {
  throw new Error('Missing element with id="gestureOutput"');
}

let lastVideoTime = -1;

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function renderLoop(time) {
  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;

    const result = gestureRecognizer.recognizeForVideo(video, performance.now());
    const gestures = result.gestures.map(
      (handGestures) => handGestures[0]?.categoryName
    );

    if (gestures.includes("Closed_Fist")) {
      if (sanjiAction) sanjiAction.paused = true;
      gestureOutput.textContent = "Rock — animation paused";
    } else if (gestures.includes("Open_Palm")) {
      if (sanjiAction) sanjiAction.paused = false;
      gestureOutput.textContent = "Paper — animation playing";
    } else {
      gestureOutput.textContent = "Show an open hand or a closed fist";
    }
  }

   timer.update(time);
  if (mixer) mixer.update(timer.getDelta());

  renderer.render(scene, camera);
  requestAnimationFrame(renderLoop);
}

requestAnimationFrame(renderLoop);