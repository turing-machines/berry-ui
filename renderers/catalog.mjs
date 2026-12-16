import {z} from 'zod'
import manifest from './package.json' with {type: 'json'}
import {shadcnComponentDefinitions} from '@json-render/shadcn/catalog'
import {glyphs} from '../shared/ui/glyphs.ts'

export const catalogId='urn:berry:json-render:shadcn:1'
export const componentDefinitions={...shadcnComponentDefinitions,
  Authorization:{description:'Identify a connection managed by the operator in Connected Accounts. Supply a resource name or a public connection label. Keep credentials out of the document.',
    props:z.object({target:z.object({resource:z.string().min(1).max(128),parameters:z.object({name:z.string().min(1).max(512),destination:z.string().min(1).max(512)}).strict().optional()}).strict()}),slots:[],events:[]},
  Package:{description:'Display a package and revision or an installation ID. Operators install packages with the Berry CLI.',
    props:z.object({target:z.union([z.object({package:z.string().min(1).max(512),revision:z.string().min(1).max(512)}).strict(),z.object({id:z.string().min(1).max(512)}).strict()])}),slots:[],events:[]},
  Setting:{description:'A compact setting supplied by the client hosting this interface. Use an exact setting id supported by that client. The host supplies its label, current value, validation and actions. Rendering never changes settings; the person edits and saves here. Do not repeat field labels or status messages around this control.',
    props:z.object({id:z.string().min(1).max(128),target:z.string().max(1024).optional()}),slots:[],events:[]},
  Card:{...shadcnComponentDefinitions.Card,
    description:shadcnComponentDefinitions.Card.description+' Only a root Card may opt into collapsible and dockable independently. Both default to false. Opting in requires a title and gives Berry ownership of the single integrated card header. Keep compact controls, including Connector, directly in the conversation without either option.',
    props:shadcnComponentDefinitions.Card.props.extend({icon:z.enum(Object.keys(glyphs)).optional(),collapsible:z.boolean().optional(),dockable:z.boolean().optional()})},
  Connector:{description:'A compact Cloud app card with connected accounts and Connect, Reconnect, Disconnect, Add account and Disconnect all controls inline. Use directly in chat without a wrapper or dock. Provider login opens in the browser; disconnection affecting other runtimes asks for confirmation. Rendering performs no action. Read berry_account_connectors_list for the exact applicationId. Names, icons and account status come from Berry. Installed runtime packages with account login use Package instead. No on events or children are needed.',
    props:z.object({applicationId:z.string().min(1).max(1024)}),slots:[],events:[]},
  ReferenceChip:{description:'Open existing work in Berry. Use kind:session for an exact session ID, kind:thread for a thread within a session, or kind:execution for an exact admitted child execution ID. Opening starts no agent or generation. Title and detail describe the reference at the time of this message; they are not live status. Files use ordinary conversation attachments, never ReferenceChip.',
    props:z.object({title:z.string().min(1).max(256),detail:z.string().max(65536),reference:z.discriminatedUnion('kind',[
      z.object({kind:z.literal('session'),id:z.string().min(1).max(512).regex(/^[A-Za-z0-9._:/-]+$/)}).strict(),
      z.object({kind:z.literal('thread'),id:z.string().min(1).max(512).regex(/^[A-Za-z0-9._:/-]+$/)}).strict(),
      z.object({kind:z.literal('execution'),id:z.string().min(1).max(512).regex(/^[A-Za-z0-9._:/-]+$/)}).strict(),
    ])}),slots:[],events:[]}}
export const bindingSchema={type:'object',properties:{$state:{type:'string',pattern:'^/'},$bindState:{type:'string',pattern:'^/'}},minProperties:1,maxProperties:1,additionalProperties:false}

export function describeCatalog() {
  const components=Object.fromEntries(Object.entries(componentDefinitions).map(([name,definition])=>{
    const props=z.object(Object.fromEntries(Object.entries(definition.props.shape).map(([name,field])=>[name,field.isNullable() ? field.optional() : field]))).strict()
    const schema=z.toJSONSchema(props)
    delete schema.$schema
    return [name,{description:definition.description,slots:definition.slots ?? [],events:definition.events ?? [],
      schema:{...schema,properties:Object.fromEntries(Object.entries(schema.properties).map(([name,value])=>[name,{anyOf:[value,bindingSchema]}]))}}]
  }))
  return {id:catalogId,title:'shadcn/ui for json-render',upstream:'@json-render/shadcn@'+manifest.dependencies['@json-render/shadcn'],updates:true,components}
}
