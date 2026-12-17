export interface SubjectManifest {
  id: string;
  code: string;
  name: string;
  version: string;
  description: string;
  prerequisites: string[];
  assetDependencies: string[];
  worldTitle: string;
}
