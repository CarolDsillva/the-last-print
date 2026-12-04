// LeafIndex - registers The Last Print LEAF scenarios (one per v3 done criterion). Test-only.
import { scenariosIndex } from 'Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator';
import { ScenarioMetadata } from 'Leaf.lspkg/Scenarios/scenario/ScenarioMetadata';
import { LastPrintDC1Scenario } from './LastPrintDC1Scenario';
import { LastPrintDC2Scenario } from './LastPrintDC2Scenario';
import { LastPrintDC3Scenario } from './LastPrintDC3Scenario';
import { LastPrintDC4Scenario } from './LastPrintDC4Scenario';
import { LastPrintDC5Scenario } from './LastPrintDC5Scenario';

@component
export class LeafIndex extends BaseScriptComponent {
  @scenariosIndex
  static scenariosIndex: ScenarioMetadata[] = [
    { id: 'dc1-pull-to-centre', typename: LastPrintDC1Scenario.getTypeName() },
    { id: 'dc2-tree-supports', typename: LastPrintDC2Scenario.getTypeName() },
    { id: 'dc3-layer-switch', typename: LastPrintDC3Scenario.getTypeName() },
    { id: 'dc4-removal-guide', typename: LastPrintDC4Scenario.getTypeName() },
    { id: 'dc5-move-rotate-zoom-fit', typename: LastPrintDC5Scenario.getTypeName() },
  ];
}
