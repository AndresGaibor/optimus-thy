import { TabsList, TabsTrigger } from '../../design-system';
import { CASO_TABS } from './casoUtils';

/** Navegación interna del caso con pestañas de línea inferior. */
export function CasoNavegacion() {
  return (
    <TabsList aria-label="Secciones del caso">
      {CASO_TABS.map((tab) => (
        <TabsTrigger
          key={tab.value}
          value={tab.value}
          className="data-[state=active]:border-primary data-[state=active]:text-primary"
        >
          {tab.label}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
