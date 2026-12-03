import {
  Color, CylinderGeometry, GridHelper, Group, Line, LineBasicMaterial, BufferGeometry,
  Mesh, MeshBasicMaterial, OrthographicCamera, Scene, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
import type { Joint, Pose, Vec3 } from '../../../shared/motion';

export type View = 'angle' | 'front' | 'side';
const up = new Vector3(0, 1, 0);

export function createStage(host: HTMLDivElement, joints: readonly Joint[], tint: number, center: Vec3) {
  const scene = new Scene();
  scene.background = new Color(0x1c2121);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.02, 50);
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);

  const grid = new GridHelper(14, 56, 0x657773, 0x34403e);
  const floor = Math.min(0, center[1] - 0.94);
  grid.position.set(center[0], floor, center[2]);
  scene.add(grid);
  const axis = new Line(new BufferGeometry().setFromPoints([
    new Vector3(center[0], floor + 0.005, center[2] - 1.8),
    new Vector3(center[0], floor + 0.005, center[2] + 1.8),
  ]), new LineBasicMaterial({ color: 0x84908d }));
  scene.add(axis);
  const geometry = new SphereGeometry(1, 14, 10);
  const linkGeometry = new CylinderGeometry(0.014, 0.014, 1, 8);
  const regular = new MeshBasicMaterial({ color: tint });
  const highlight = new MeshBasicMaterial({ color: 0xffe59c });
  const links = new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(0.69) });
  const figure = new Group();
  scene.add(figure);
  const parts = joints.map(joint => {
    const node = new Mesh(geometry, regular);
    const bone = new Mesh(linkGeometry, links);
    figure.add(node, bone);
    return { joint, node, bone };
  });
  let currentView: View = 'angle';
  function render() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const size = Math.max(1.33, 0.83 / aspect);
    renderer.setSize(width, height, false);
    camera.top = size;
    camera.bottom = -size;
    camera.left = -size * aspect;
    camera.right = size * aspect;
    const [x, y, z] = center;
    const eye = { angle: [2.35, 1.3, 4.8], front: [0, 0.55, 5], side: [5, 0.55, 0] }[currentView];
    camera.position.set(x + eye[0], y + eye[1], z + eye[2]);
    camera.lookAt(x, y, z);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const resize = new ResizeObserver(render);
  resize.observe(host);
  const direction = new Vector3();
  const origin = new Vector3();
  const destination = new Vector3();
  return {
    update(pose: Pose, selected: string, view: View) {
      currentView = view;
      for (const { joint, node, bone } of parts) {
        const point = pose[joint.id];
        const parent = joint.parent ? pose[joint.parent] : null;
        node.visible = !!point;
        bone.visible = !!(point && parent);
        if (!point) continue;
        const active = joint.id === selected;
        node.position.fromArray(point);
        node.scale.setScalar(active ? 0.062 : joint.id === 'head' ? 0.073 : 0.029);
        node.material = active ? highlight : regular;
        if (!parent) continue;
        origin.fromArray(parent);
        destination.fromArray(point);
        direction.subVectors(destination, origin);
        bone.position.lerpVectors(origin, destination, 0.5);
        bone.scale.y = direction.length();
        bone.quaternion.setFromUnitVectors(up, direction.normalize());
      }
      render();
    },
    dispose() {
      resize.disconnect();
      grid.geometry.dispose();
      (Array.isArray(grid.material) ? grid.material : [grid.material]).forEach(material => material.dispose());
      axis.geometry.dispose();
      axis.material.dispose();
      geometry.dispose();
      linkGeometry.dispose();
      regular.dispose();
      highlight.dispose();
      links.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
