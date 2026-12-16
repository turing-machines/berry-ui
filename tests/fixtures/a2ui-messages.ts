import {catalogId} from '../../../adapters/a2ui/forms.ts'
import type {Value} from '../../../runtime/memory/value.ts'

export const hostileText='</script><script>globalThis.injected=true</script>'
export const messages:Value[]=[
  {version:'v0.9.1',createSurface:{surfaceId:'notes',catalogId,sendDataModel:true}},
  {version:'v0.9.1',updateComponents:{surfaceId:'notes',components:[
    {id:'root',component:'Card',child:'form'},
    {id:'form',component:'Column',children:['title','note','confirm','save','hostile']},
    {id:'title',component:'Text',text:'Declarative notes',variant:'h1'},
    {id:'note',component:'TextField',label:'Note',value:{path:'/note'}},
    {id:'confirm',component:'CheckBox',label:'Confirmed',value:{path:'/confirmed'}},
    {id:'save',component:'Button',child:'save-label',variant:'primary',action:{event:{name:'save',context:{note:{path:'/note'},confirmed:{path:'/confirmed'}}}}},
    {id:'save-label',component:'Text',text:'Save note'},
    {id:'hostile',component:'Text',text:hostileText},
  ]}},
  {version:'v0.9.1',updateDataModel:{surfaceId:'notes',path:'/',value:{note:'',confirmed:false}}},
]
export const documentBytes=(items:readonly Value[]=messages)=>Buffer.from(items.map(item=>JSON.stringify(item)).join('\n'))

