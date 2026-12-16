# Berry UI

Berry UI provides React and React Native components for agent interfaces. Try the interactive showcase to explore chat, file previews and approval flows. It runs locally without a provider key.

## Run the showcase from source

The build scripts live in [Berry](https://github.com/turing-machines/berry). Start with a Berry checkout and its pinned `berry-ui` submodule. Use Git, Node.js 26.13.0 with npm and the [native build tools for your platform](https://github.com/turing-machines/berry#run-from-source).

```sh
git clone --recurse-submodules https://github.com/turing-machines/berry.git
cd berry
npm run dependencies:install -- berry-ui/shared berry-ui/renderers
npm run ui:showcase
```

Already have Berry? From its root, run `git submodule update --init --checkout berry-ui`, then run the two npm commands above.

Open the printed URL. Choose **Invoice approval** and click **Approve invoice**. The status changes to **Approved**. Try **Chat with files** to preview a local attachment, or search for a component to see its props and example JSON. Press Ctrl+C in the terminal to stop the server.

## Build a package for your application

To keep the package, choose a **new output directory**. In a POSIX shell, run these commands from the same Berry root.

```sh
kit="$(mktemp -d)/berry-ui"
npm run ui:package -- "$kit"
npm run ui:showcase -- "$kit"
```

After stopping the preview, switch to your application in the same shell and run `npm install "$kit/berry-ui-1.0.0.tgz"`. Install the peer dependencies for your platform. The generated `package/package.json` lists their supported versions.

## Use the components

The application supplies data and actions. The controls read their appearance from one `StyleProvider`.

```jsx
import {Button, Card, CardHeader, StyleProvider, Text} from '@berry/ui'

export function Review({invoice, approve}) {
  return <StyleProvider><Card>
    <CardHeader title={invoice.number} />
    <Text>{invoice.summary}</Text>
    <Button label="Approve invoice" disabled={invoice.approved} onPress={approve} />
  </Card></StyleProvider>
}
```

The Web target uses React, React DOM and React Native Web. Metro selects the native controls for React Native applications using Expo vector icons and safe-area context. Both targets use the platform's own input, focus and accessibility behavior. TypeScript users get the shared view and style types from React Native. When using DOM and React Native types together, enable `skipLibCheck` for their overlapping platform globals. Application props can still be checked with `strict`.

## Integrate a web application

Use `@berry/ui/web` for browser file selection, message rendering and file previews. Local images and videos get thumbnails in the attachment strip. Serve the document decoders exported under `@berry/ui/assets/` and the Mermaid decoder exported by `@berry/ui/diagram` alongside the host page under their supplied filenames. The packaged showcase already includes these files.

For an agent-authored document, `@berry/ui/catalog` supplies the installed renderer's component descriptions, props, slots and events.

The [shared styles](shared/ui/styles.ts) define the themes used by Berry clients and documentation.
Berry UI uses the [Apache License 2.0](LICENSE). Bundled icons retain their [upstream notices](shared/assets/icons/).
