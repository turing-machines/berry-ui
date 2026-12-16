export const pickPackage = (maximum: number) => new Promise<{name: string; bytes: Uint8Array} | null>((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'; input.accept = '.bundle,.bundle.cbor,.json,.zip,.tar,application/json,application/cbor-seq,application/zip,application/x-tar'
    input.oncancel = () => resolve(null)
    input.onchange = () => {
      void (async () => {
        const file = input.files?.[0]
        if (!file) return resolve(null)
        if (file.size > maximum) throw new Error(`Choose a package smaller than ${maximum / 1024 / 1024} MiB`)
        resolve({name: file.name, bytes: new Uint8Array(await file.arrayBuffer())})
      })().catch(reject)
    }
    input.click()
  })
