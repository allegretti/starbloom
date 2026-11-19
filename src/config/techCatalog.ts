// Single source of truth lives in scripts/techCatalog.mjs (shared by CLI scripts and UI).
export {
  TECH_CATALOG,
  TECH_DETECTION_RULES,
  getTechByKey,
  findTechForPackage,
  hasProjectDep,
  hasAnyProjectDep,
  findTechForFile,
  findTechForFolder,
  type SvgVariant,
  type TechDefinition,
  type FileTechContext,
  type TechDetectionRule,
} from '../../scripts/techCatalog.mjs';
