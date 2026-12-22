import { useEffect, useState } from 'react'
import { Aneis, Logo } from './marca'

/** Cobre a abertura. O banco dorme quando ninguém usa e leva um instante para responder: o Kai abre o olho junto com ele. */
export function Despertar({ pronto }: { pronto: boolean }) {
  const [fase, setFase] = useState<'dormindo' | 'acordado' | 'fora'>('dormindo')
  // só a primeira resposta conta: depois disso, consultar a sessão de novo não cobre a tela
  useEffect(() => { if (pronto) setFase((f) => (f === 'dormindo' ? 'acordado' : f)) }, [pronto])
  useEffect(() => {
    if (fase !== 'acordado') return
    const relogio = setTimeout(() => setFase('fora'), 600)
    return () => clearTimeout(relogio)
  }, [fase])
  if (fase === 'fora') return null
  return (
    <div className={`despertar ${fase}`} role="status">
      <span className="so-leitor">Abrindo o Kai…</span>
      <Aneis partes={[0, 0, 0]}><Logo /></Aneis>
    </div>
  )
}
