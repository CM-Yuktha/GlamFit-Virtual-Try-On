export type StudioKind = "makeup" | "clothes";
export type MakeupType = "lipstick" | "blush" | "eyeshadow" | "foundation";

export type MakeupLayer = {
  makeupType: MakeupType;
  colorHex: string;
  colorName: string;
  intensity: number;
};

export type MakeupSettings = {
  kind: "makeup";
  makeupType: MakeupType;
  colorHex: string;
  colorName: string;
  intensity: number;
  layers: MakeupLayer[];
};

export type CustomGarment = {
  file: File;
  url: string;
  name: string;
  description: string;
};

export type ClothesSettings = {
  kind: "clothes";
  garmentId: string | null;
  customGarment?: CustomGarment | null;
  seed: number;
};

export type StudioSettings = MakeupSettings | ClothesSettings;
export type Photo = { file: File; url: string };

export type GeneratedLook = {
  id: string;
  image: string;
  title: string;
  settings: StudioSettings;
};

export type StudioStep = 1 | 2 | 3;
