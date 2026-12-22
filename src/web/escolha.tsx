type Props = { nome: string; rotulo: string; opcoes: Record<string, string>; inicial?: string; valor?: string; aoMudar?: (v: string) => void; disabled?: boolean }

/** Poucas opções, todas à vista. No lugar da lista do sistema, que tem a cara do aparelho e não a do Kai. */
export const Escolha = ({ nome, rotulo, opcoes, inicial, valor, aoMudar, disabled }: Props) => (
  <fieldset className="escolha" disabled={disabled}>
    <legend>{rotulo}</legend>
    <div>
      {Object.entries(opcoes).map(([v, texto]) => (
        <label key={v}>
          <input type="radio" name={nome} value={v} className="so-leitor" {...(aoMudar ? { checked: v === valor, onChange: () => aoMudar(v) } : { defaultChecked: v === inicial })} />
          <span>{texto}</span>
        </label>
      ))}
    </div>
  </fieldset>
)
