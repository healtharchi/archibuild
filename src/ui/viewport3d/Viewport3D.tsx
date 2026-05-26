import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useBuildingStore } from "../../app/store/buildingStore";
import { toMesh3D } from "../../domain/generators/meshGenerator";

export function Viewport3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const animFrameRef = useRef<number>(0);
  const model = useBuildingStore((s) => s.model);

  // Init renderer once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x1e2030);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x1e2030, 80000, 200000);
    sceneRef.current = scene;

    // Lighting
    scene.add(new THREE.HemisphereLight(0xbbd4ff, 0x443322, 0.7));
    const dir = new THREE.DirectionalLight(0xfff5e0, 1.2);
    dir.position.set(15000, 25000, 12000);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 100;
    dir.shadow.camera.far = 100000;
    dir.shadow.camera.left = -20000;
    dir.shadow.camera.right = 20000;
    dir.shadow.camera.top = 20000;
    dir.shadow.camera.bottom = -20000;
    dir.shadow.bias = -0.0002;
    scene.add(dir);

    // Grid helper
    const grid = new THREE.GridHelper(20000, 20, 0x444455, 0x333344);
    scene.add(grid);

    // Camera
    const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 100, 200000);
    camera.position.set(10000, 4500, 10000);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controlsRef.current = controls;

    let stopped = false;
    const animate = () => {
      if (stopped) return;
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    return () => {
      stopped = true;
      cancelAnimationFrame(animFrameRef.current);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  // Update mesh when model changes
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!scene) return;

    if (modelGroupRef.current) {
      scene.remove(modelGroupRef.current);
    }
    const group = toMesh3D(model);
    // Enable shadows on all meshes
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    scene.add(group);
    modelGroupRef.current = group;

    // Auto-fit camera to building bounding box
    if (camera && controls) {
      const box = new THREE.Box3().setFromObject(group);
      if (!box.isEmpty()) {
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const fov = camera.fov * (Math.PI / 180);
        const dist = (maxDim / 2) / Math.tan(fov / 2) * 2.0;
        camera.position.set(center.x + dist * 0.7, center.y + dist * 0.5, center.z + dist * 0.7);
        camera.lookAt(center);
        controls.target.copy(center);
        controls.update();
      }
    }
  }, [model]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}
