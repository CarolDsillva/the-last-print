// LeafIndex - registers The Last Print LEAF scenarios (v3 guide criteria + v4 home / Preview & Fit criteria). Test-only.
import { scenariosIndex } from 'Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator';
import { ScenarioMetadata } from 'Leaf.lspkg/Scenarios/scenario/ScenarioMetadata';
import { LastPrintDC1Scenario } from './LastPrintDC1Scenario';
import { LastPrintDC2Scenario } from './LastPrintDC2Scenario';
import { LastPrintDC3Scenario } from './LastPrintDC3Scenario';
import { LastPrintDC4Scenario } from './LastPrintDC4Scenario';
import { LastPrintDC5Scenario } from './LastPrintDC5Scenario';
import { LastPrintV4HomeScenario } from './LastPrintV4Home';
import { LastPrintV4FitTrueSizeScenario } from './LastPrintV4FitTrueSize';
import { LastPrintV4RotateZoomScenario } from './LastPrintV4RotateZoom';
import { LastPrintV4TrueSizeFitScenario } from './LastPrintV4TrueSizeFit';
import { LastPrintV4HomeBothScenario } from './LastPrintV4HomeBoth';

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    { id: 'dc1-pull-to-centre', typename: LastPrintDC1Scenario.getTypeName() },
    { id: 'dc2-tree-supports', typename: LastPrintDC2Scenario.getTypeName() },
    { id: 'dc3-layer-switch', typename: LastPrintDC3Scenario.getTypeName() },
    { id: 'dc4-removal-guide', typename: LastPrintDC4Scenario.getTypeName() },
    { id: 'dc5-move-rotate-zoom-fit', typename: LastPrintDC5Scenario.getTypeName() },
    { id: 'v4-dc1-home', typename: LastPrintV4HomeScenario.getTypeName() },
    { id: 'v4-dc2-fit-true-size', typename: LastPrintV4FitTrueSizeScenario.getTypeName() },
    { id: 'v4-dc3-rotate-zoom', typename: LastPrintV4RotateZoomScenario.getTypeName() },
    { id: 'v4-dc4-true-size-fit', typename: LastPrintV4TrueSizeFitScenario.getTypeName() },
    { id: 'v4-dc6-home-both', typename: LastPrintV4HomeBothScenario.getTypeName() },
  ];
}
