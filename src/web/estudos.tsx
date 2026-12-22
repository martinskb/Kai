import { createContext, useContext, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import type { listarEstudos } from '../server/regras/estudos'
import type { listarMaterias } from '../server/regras/materias'
import { api } from './api'
import { useDados } from './comum'

export type ListaDeMaterias = Awaited<ReturnType<typeof listarMaterias>>
export type Estudo = Awaited<ReturnType<typeof listarEstudos>>[number]

const Contexto = createContext<ReturnType<typeof useDados<Estudo[]>>>(null!)
/** Uma lista só para o menu e as telas; atualiza a cada troca de tela. */
export const useEstudos = () => useContext(Contexto)

export function ComEstudos({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <Contexto value={useDados(() => api<Estudo[]>('/api/estudos'), 'estudos', pathname)}>{children}</Contexto>
}

const somar = (e: Estudo, campo: 'totalQuestoes' | 'certas') => e.materias.reduce((n, m) => n + m[campo], 0)
export const totais = (e: Estudo) => ({ totalQuestoes: somar(e, 'totalQuestoes'), certas: somar(e, 'certas') })

/** O que dizer do estudo em uma linha. */
export function situacao(e: Estudo): string {
  const { totalQuestoes, certas } = totais(e)
  const faltam = e.materiais.reduce((n, m) => n + m.faltam, 0)
  if (totalQuestoes > 0) return `${certas} de ${totalQuestoes} certas`
  if (faltam > 0) return `${faltam} para conferir`
  const n = e.materiais.length
  const ler = e.materias.reduce((t, m) => t + m.conteudos, 0)
  if (ler > 0) return ler === 1 ? '1 leitura' : `${ler} leituras`
  return n > 0 ? (n === 1 ? '1 material' : `${n} materiais`) : 'Vazio por enquanto'
}

/** A matéria em que mais falta acertar. */
export const daVez = (e: Estudo) =>
  e.materias.filter((m) => m.totalQuestoes > 0).toSorted((a, b) => (b.totalQuestoes - b.certas) - (a.totalQuestoes - a.certas))[0]
