import { useEffect, useState } from "react";
import { toast } from "sonner";
import { aUnidadBase, unidadLabel, unidadesDeCompra, type UnidadBase } from "@shared/unidades";
import { valorNeto, variacion as calcVariacion } from "@shared/precios";
import type { Compra } from "@shared/tipos";
import { compraSchema, erroresPorCampo } from "@shared/validacion";
import { Campo, ErrorFormulario, aria } from "@/components/Campo";
import { PanelFormulario } from "@/components/Panel";
import { Variacion } from "@/components/Variacion";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { usePrecio } from "@/lib/config";
import { decimalEditable, hoyLocal, parseDecimal, parseMonto, precioUnitario } from "@/lib/formato";
import { useGuardarCompra } from "@/lib/insumos";
import { useProveedores } from "@/lib/proveedores";

const NUEVO = "__nuevo";

export function CompraForm({
  abierto,
  onAbiertoChange,
  insumo,
  compra,
  sugerencia,
}: {
  abierto: boolean;
  onAbiertoChange: (v: boolean) => void;
  insumo: {
    id: number;
    nombre: string;
    unidadBase: UnidadBase;
    /** Para comparar en vivo y precargar valores. */
    ultima?: Compra | null;
    vigentePrecioBaseNeto?: number | null;
  };
  /** Si viene, se edita esta compra. */
  compra?: Compra;
  /** Cantidad sugerida (ej. el envase de un producto escaneado: 1 kg). */
  sugerencia?: { cantidad: number; unidad: string } | null;
}) {
  const guardar = useGuardarCompra(insumo.id, compra?.id);
  const proveedores = useProveedores();
  const precio = usePrecio();
  const unidades = unidadesDeCompra(insumo.unidadBase);

  const [fecha, setFecha] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [unidad, setUnidad] = useState(unidades[0]);
  const [valor, setValor] = useState("");
  const [incluyeIva, setIncluyeIva] = useState(true);
  const [proveedorSel, setProveedorSel] = useState("");
  const [proveedorNuevo, setProveedorNuevo] = useState("");
  const [notas, setNotas] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!abierto) return;
    const base = compra ?? insumo.ultima; // al registrar, precarga lo de la última compra
    setFecha(compra?.fecha ?? hoyLocal());
    // La cantidad del envase escaneado tiene prioridad sobre la de la última compra
    const s = !compra && sugerencia && unidades.includes(sugerencia.unidad) ? sugerencia : null;
    setCantidad(s ? decimalEditable(s.cantidad) : base ? decimalEditable(base.cantidad) : "");
    setUnidad(s ? s.unidad : base && unidades.includes(base.unidad) ? base.unidad : unidades[0]);
    setValor(compra ? String(compra.valor) : "");
    setIncluyeIva(base?.incluyeIva ?? true);
    setProveedorSel(base?.proveedorId ? String(base.proveedorId) : "");
    setProveedorNuevo("");
    setNotas(compra?.notas ?? "");
    setErrores({});
    guardar.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  // Cálculo en vivo del precio por unidad base
  const nCantidad = parseDecimal(cantidad);
  const nValor = parseMonto(valor);
  const cantidadBase = Number.isFinite(nCantidad) ? aUnidadBase(nCantidad, unidad, insumo.unidadBase) : null;
  const precioBaseNeto =
    cantidadBase && cantidadBase > 0 && Number.isFinite(nValor)
      ? valorNeto(nValor, incluyeIva, precio.iva) / cantidadBase
      : null;
  const variacion =
    precioBaseNeto != null && !compra ? calcVariacion(precioBaseNeto, insumo.vigentePrecioBaseNeto) : null;

  function enviar() {
    const esNuevo = proveedorSel === NUEVO;
    const r = compraSchema.safeParse({
      fecha,
      cantidad: Number.isFinite(nCantidad) ? nCantidad : undefined,
      unidad,
      valor: Number.isFinite(nValor) ? nValor : undefined,
      incluyeIva,
      proveedorId: !esNuevo && proveedorSel ? Number(proveedorSel) : null,
      proveedorNuevo: esNuevo ? proveedorNuevo : null,
      notas,
    });
    if (!r.success) {
      setErrores(erroresPorCampo(r.error));
      return;
    }
    if (esNuevo && !r.data.proveedorNuevo) {
      setErrores({ proveedorNuevo: "Escribe el nombre del proveedor nuevo." });
      return;
    }
    setErrores({});
    guardar.mutate(r.data, {
      onSuccess: () => {
        toast.success(compra ? "Compra actualizada" : "Compra registrada");
        onAbiertoChange(false);
      },
      onError: (e) => e instanceof ApiError && setErrores(e.campos),
    });
  }

  const base = unidadLabel(insumo.unidadBase);

  return (
    <PanelFormulario
      abierto={abierto}
      onAbiertoChange={onAbiertoChange}
      titulo={compra ? "Editar compra" : "Registrar compra"}
      descripcion={insumo.nombre}
      onSubmit={enviar}
      guardando={guardar.isPending}
    >
      <ErrorFormulario mensaje={guardar.error && Object.keys(errores).length === 0 ? guardar.error.message : null} />

      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Campo id="compra-cantidad" label="Cantidad comprada" requerido error={errores.cantidad}>
          <Input
            {...aria("compra-cantidad", errores.cantidad)}
            inputMode="decimal"
            autoComplete="off"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            placeholder="Ej. 1"
          />
        </Campo>
        <Campo id="compra-unidad" label="Unidad" error={errores.unidad}>
          <NativeSelect
            {...aria("compra-unidad", errores.unidad)}
            value={unidad}
            onChange={(e) => setUnidad(e.target.value)}
            disabled={unidades.length === 1}
            className="w-28"
          >
            {unidades.map((u) => (
              <option key={u} value={u}>
                {unidadLabel(u)}
              </option>
            ))}
          </NativeSelect>
        </Campo>
      </div>

      <Campo id="compra-valor" label="Valor pagado" requerido error={errores.valor}>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">$</span>
          <Input
            {...aria("compra-valor", errores.valor)}
            inputMode="numeric"
            autoComplete="off"
            className="num pl-7"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="Ej. 1.190"
          />
        </div>
      </Campo>

      <div className="flex items-center gap-3">
        <Checkbox
          id="compra-iva"
          checked={incluyeIva}
          onCheckedChange={(v) => setIncluyeIva(v === true)}
          className="size-5"
        />
        <Label htmlFor="compra-iva" className="py-2 text-base font-normal">
          El valor incluye IVA
        </Label>
      </div>

      {/* Resultado en vivo */}
      <div className="rounded-lg border border-primary/20 bg-accent px-4 py-3" aria-live="polite">
        {precioBaseNeto != null ? (
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p>
              <span className="num text-xl font-bold">{precioUnitario(precio.mostrar(precioBaseNeto))}</span>
              <span className="text-muted-foreground"> / {base} {precio.etiqueta}</span>
            </p>
            {variacion != null && (
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                vs. precio actual <Variacion valor={variacion} />
              </span>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Ingresa cantidad y valor para ver el precio por {base}.
          </p>
        )}
      </div>

      <Campo id="compra-proveedor" label="Proveedor / lugar de compra" error={errores.proveedorId}>
        <NativeSelect
          {...aria("compra-proveedor", errores.proveedorId)}
          value={proveedorSel}
          onChange={(e) => setProveedorSel(e.target.value)}
        >
          <option value="">Sin indicar</option>
          {proveedores.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
          <option value={NUEVO}>+ Agregar nuevo…</option>
        </NativeSelect>
      </Campo>

      {proveedorSel === NUEVO && (
        <Campo id="compra-proveedor-nuevo" label="Nombre del proveedor nuevo" requerido error={errores.proveedorNuevo}>
          <Input
            {...aria("compra-proveedor-nuevo", errores.proveedorNuevo)}
            value={proveedorNuevo}
            onChange={(e) => setProveedorNuevo(e.target.value)}
            placeholder="Ej. Supermercado del barrio"
            autoFocus
            maxLength={80}
          />
        </Campo>
      )}

      <Campo id="compra-fecha" label="Fecha de compra" requerido error={errores.fecha}>
        <Input
          {...aria("compra-fecha", errores.fecha)}
          type="date"
          max={hoyLocal()}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
      </Campo>

      <Campo id="compra-notas" label="Notas" error={errores.notas} ayuda="Opcional. Ej. oferta, marca.">
        <Textarea
          {...aria("compra-notas", errores.notas, true)}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={2}
          maxLength={500}
          className="bg-card text-base"
        />
      </Campo>
    </PanelFormulario>
  );
}
