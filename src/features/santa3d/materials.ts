import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import { fabricNormal, furNormal, leatherNormal } from "./textures";

export interface SantaMaterials {
  velvet: MeshPhysicalMaterial;
  leather: MeshPhysicalMaterial;
  boot: MeshPhysicalMaterial;
  sole: MeshStandardMaterial;
  gold: MeshPhysicalMaterial;
  furBase: MeshStandardMaterial;
  dispose(): void;
}

/** Physically based materials. Velvet gets its look from "sheen": cloth is brighter when seen at a grazing angle. */
export function createMaterials(): SantaMaterials {
  const fabric = fabricNormal(256, 1.5);
  fabric.repeat.set(22, 22);
  const velvet = new MeshPhysicalMaterial({
    color: new Color("#6f0715"),
    roughness: 0.9,
    metalness: 0,
    sheen: 0.8,
    sheenColor: new Color("#e23a3a"),
    sheenRoughness: 0.38,
    normalMap: fabric,
  });
  velvet.normalScale.set(0.8, 0.8);

  const grain = leatherNormal(512, 2.2);
  grain.repeat.set(7, 7);
  const leather = new MeshPhysicalMaterial({
    color: new Color("#1c1512"),
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
    normalMap: grain,
  });
  leather.normalScale.set(0.7, 0.7);

  const bootGrain = leatherNormal(512, 1.8);
  bootGrain.repeat.set(5, 5);
  const boot = new MeshPhysicalMaterial({
    color: new Color("#0a0808"),
    roughness: 0.48,
    metalness: 0,
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
    normalMap: bootGrain,
  });
  boot.normalScale.set(0.55, 0.55);

  const sole = new MeshStandardMaterial({ color: "#1c1512", roughness: 0.75 });
  const gold = new MeshPhysicalMaterial({
    color: new Color("#e2ab2c"),
    metalness: 1,
    roughness: 0.2,
    clearcoat: 0.3,
  });
  const fn = furNormal();
  fn.repeat.set(3, 3);
  const furBase = new MeshStandardMaterial({ color: "#e6e2d8", roughness: 1, normalMap: fn });

  return {
    velvet,
    leather,
    boot,
    sole,
    gold,
    furBase,
    dispose() {
      for (const m of [velvet, leather, boot, sole, gold, furBase]) {
        m.map?.dispose();
        m.normalMap?.dispose();
        m.dispose();
      }
    },
  };
}
