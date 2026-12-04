// LeafIndex - registers The Last Print LEAF scenarios (one per done criterion). Test-only.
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
    { id: 'dc1-shelf-pinch', typename: LastPrintDC1Scenario.getTypeName() },
    { id: 'dc2-move-rotate-scale', typename: LastPrintDC2Scenario.getTypeName() },
    { id: 'dc3-verdict', typename: LastPrintDC3Scenario.getTypeName() },
    { id: 'dc4-remove-supports', typename: LastPrintDC4Scenario.getTypeName() },
    { id: 'dc5-assistant-line', typename: LastPrintDC5Scenario.getTypeName() },
  ];
}
