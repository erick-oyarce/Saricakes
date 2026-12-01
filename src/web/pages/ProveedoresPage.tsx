import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EllipsisVertical, Pencil, Plus, Store, Trash2 } from "lucide-react";
import type { Proveedor } from "@shared/tipos";
import { erroresPorCampo, proveedorSchema } from "@shared/validacion";
import { Campo, ErrorFormulario, aria } from "@/components/Campo";
import { Confirmar } from "@/components/Confirmar";
import { Encabezado } from "@/components/Encabezado";
import { EstadoVacio } from "@/components/EstadoVacio";
import { PanelFormulario } from "@/components/Panel";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { useEliminarProveedor, useGuardarProveedor, useProveedores } from "@/lib/proveedores";
import { ErrorCarga } from "./InsumosPage";

type Dialogo = { tipo: "form"; proveedor?: Proveedor } | { tipo: "eliminar"; proveedor: Proveedor } | null;

export default function ProveedoresPage() {
  const { data, isPending, isError, refetch } = useProveedores();
  const eliminar = useEliminarProveedor();
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const cerrar = (v: boolean) => !v && setDialogo(null);

  return (
    <>
      <Encabezado
        titulo="Proveedores"
        descripcion="Dónde compras tus insumos"
        acciones={
          !!data?.length && (
            <Button onClick={() => setDialogo({ tipo: "form" })}>
              <Plus aria-hidden="true" /> Nuevo
            </Button>
          )
        }
      />

      {isError ? (
        <ErrorCarga onReintentar={() => refetch()} />
      ) : isPending ? (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : data.length === 0 ? (
        <EstadoVacio
          icono={Store}
          titulo="Aún no tienes proveedores"
          descripcion="Registra los lugares donde compras. También puedes crearlos al registrar una compra."
          accion={
            <Button onClick={() => setDialogo({ tipo: "form" })}>
              <Plus aria-hidden="true" /> Agregar proveedor
            </Button>
          }
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {data.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{p.nombre}</p>
                <p className="text-sm text-muted-foreground">
                  {p.compras === 0 ? "Sin compras" : `${p.compras} ${p.compras === 1 ? "compra" : "compras"}`}
                  {p.notas && <> · {p.notas}</>}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Acciones de ${p.nombre}`}>
                    <EllipsisVertical aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem className="h-11" onSelect={() => setDialogo({ tipo: "form", proveedor: p })}>
                    <Pencil aria-hidden="true" /> Editar
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    className="h-11"
                    onSelect={() => setDialogo({ tipo: "eliminar", proveedor: p })}
                  >
                    <Trash2 aria-hidden="true" /> Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}

      <ProveedorForm
        abierto={dialogo?.tipo === "form"}
        onAbiertoChange={cerrar}
        inicial={dialogo?.tipo === "form" ? dialogo.proveedor : undefined}
      />
      <Confirmar
        abierto={dialogo?.tipo === "eliminar"}
        onAbiertoChange={cerrar}
        titulo={dialogo?.tipo === "eliminar" ? `¿Eliminar "${dialogo.proveedor.nombre}"?` : ""}
        descripcion={
          dialogo?.tipo === "eliminar" &&
          (dialogo.proveedor.compras > 0 ? (
            <p>
              Tiene <strong>{dialogo.proveedor.compras} compras</strong> registradas: no se borran, pero quedarán
              sin proveedor.
            </p>
          ) : (
            <p>Esta acción no se puede deshacer.</p>
          ))
        }
        onConfirmar={() =>
          dialogo?.tipo === "eliminar" &&
          eliminar.mutate(dialogo.proveedor.id, {
            onSuccess: () => toast.success("Proveedor eliminado"),
            onError: (e) => toast.error(e.message),
          })
        }
      />
    </>
  );
}

function ProveedorForm({
  abierto,
  onAbiertoChange,
  inicial,
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  inicial?: Proveedor;
}) {
  const guardar = useGuardarProveedor(inicial?.id);
  const [nombre, setNombre] = useState("");
  const [notas, setNotas] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!abierto) return;
    setNombre(inicial?.nombre ?? "");
    setNotas(inicial?.notas ?? "");
    setErrores({});
    guardar.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  function enviar() {
    const r = proveedorSchema.safeParse({ nombre, notas });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    guardar.mutate(r.data, {
      onSuccess: () => {
        toast.success(inicial ? "Proveedor actualizado" : "Proveedor creado");
        onAbiertoChange(false);
      },
      onError: (e) => e instanceof ApiError && setErrores(e.campos),
    });
  }

  return (
    <PanelFormulario
      abierto={abierto}
      onAbiertoChange={onAbiertoChange}
      titulo={inicial ? "Editar proveedor" : "Nuevo proveedor"}
      onSubmit={enviar}
      guardando={guardar.isPending}
    >
      <ErrorFormulario mensaje={guardar.error && Object.keys(errores).length === 0 ? guardar.error.message : null} />
      <Campo id="prov-nombre" label="Nombre" requerido error={errores.nombre}>
        <Input
          {...aria("prov-nombre", errores.nombre)}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Ej. Supermercado del barrio"
          maxLength={80}
          autoComplete="off"
        />
      </Campo>
      <Campo id="prov-notas" label="Notas" error={errores.notas} ayuda="Opcional. Dirección, contacto, horarios…">
        <Textarea
          {...aria("prov-notas", errores.notas, true)}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={3}
          maxLength={500}
          className="bg-card text-base"
        />
      </Campo>
    </PanelFormulario>
  );
}
