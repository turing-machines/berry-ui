// A view names its state and marks activity or a problem independently of
// whether it shows a thread, a service or content still loading.
export type Status = Readonly<{label: string; working?: boolean; problem?: boolean}>
