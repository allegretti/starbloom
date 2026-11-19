export type SvgVariant = 'default' | 'sandwich' | 'sandwichSquare' | 'sandwichHex' | 'sandwichRounded' | 'cross';

export interface TechDefinition {
  key: string;
  label: string;
  color: string;
  textBgColor: string;
  svgPath: string | null;
  variant: SvgVariant;
  scale: number;
  packages?: string[];
  fileNames?: string[];
  fileExtensions?: string[];
  folderNames?: string[];
}

export interface FileTechContext {
  dependencies?: Set<string> | string[];
  filePath?: string;
  hasNext?: boolean;
  hasReact?: boolean;
  hasVue?: boolean;
}

export interface TechDetectionRule {
  techKey: string;
  requiredDeps?: string[];
  exclusiveDeps?: string[];
  fileSuffixes?: string[];
  fileNames?: string[];
}

export declare const TECH_CATALOG: Record<string, TechDefinition>;
export declare const TECH_DETECTION_RULES: TechDetectionRule[];

export declare function getTechByKey(key: string): TechDefinition | undefined;
export declare function findTechForPackage(packageName: string): TechDefinition | undefined;
export declare function hasProjectDep(context: FileTechContext | undefined, packageNameOrKey: string): boolean;
export declare function hasAnyProjectDep(context: FileTechContext | undefined, depNames?: string[]): boolean;
export declare function findTechForFile(filename: string, context?: FileTechContext): TechDefinition | undefined;
export declare function findTechForFolder(folderPath: string, files?: string[]): TechDefinition | undefined;
