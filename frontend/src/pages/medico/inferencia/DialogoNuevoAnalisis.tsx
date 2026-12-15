import { useState } from 'react';
import { Button, Dialog, DialogClose } from '../../../design-system';

interface DialogoNuevoAnalisisProps {
  bloqueado: boolean;
  onConfirmar: () => void;
}

/**
 * Confirma la creación de un análisis nuevo sin sustituir el historial.
 *
 * Cuándo usarlo: como acción secundaria cuando ya existe un resultado para la ecografía.
 * Cuándo no usarlo: antes del primer análisis o mientras otra operación está activa.
 * Anatomía: botón «Nuevo análisis» y diálogo con cancelación e inicio explícito.
 * Accesibilidad: el diálogo del sistema gestiona nombre, foco y cierre por teclado.
 * Responsive: acciones provistas por el diálogo del sistema se adaptan al ancho disponible.
 */
export function DialogoNuevoAnalisis({ bloqueado, onConfirmar }: DialogoNuevoAnalisisProps) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" disabled={bloqueado} onClick={() => setAbierto(true)}>
        Nuevo análisis
      </Button>
      <Dialog
        open={abierto}
        onOpenChange={setAbierto}
        title="Iniciar nuevo análisis"
        description="Se creará un análisis nuevo de esta ecografía. Los resultados y las conclusiones anteriores se conservarán."
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancelar</Button>
            </DialogClose>
            <Button
              onClick={() => {
                setAbierto(false);
                onConfirmar();
              }}
            >
              Iniciar nuevo análisis
            </Button>
          </div>
        }
      />
    </>
  );
}
