import { TabsList, TabsTrigger } from '../../design-system';
import { CASO_TABS } from './casoUtils';

/** Navegación interna del caso con pestañas de línea inferior, siempre visible. */
export function CasoNavegacion() {
  return (
    <div className="sticky top-0 z-10 -mx-1 overflow-x-auto bg-background px-1 pb-3">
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
    </div>
  );
}
