import {createContext, useContext, useMemo, type ReactNode} from 'react'
import type {ControlDensity} from './styles.ts'
type Context = Readonly<{density: ControlDensity; labelSize?: 'medium' | 'large'; description?: string | undefined}>
const Context = createContext<Context>({density: 'comfortable'})
export const useControls = () => useContext(Context)

// One nearest scope determines density. A nested form can override a toolbar
// without retaining an independent boolean that silently wins over it.
export function Controls({density, labelSize, description, children}: Context & {children: ReactNode}) {
  const parent = useControls(), hint = description ?? parent.description
  const value = useMemo(() => ({density, ...labelSize ? {labelSize} : {}, description: hint}), [density, labelSize, hint])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
