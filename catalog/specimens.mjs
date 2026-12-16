// Examples own sample values and their place in the browser. The installed
// catalog owns descriptions and validates every example during packaging.
const views = [{label: 'Overview', value: 'overview'}, {label: 'Activity', value: 'activity'}]
export const groups = {
  Layout: {
    Card: {title: 'Release review', description: 'Desktop and mobile changes'},
    Stack: {direction: 'horizontal', gap: 'md'}, Grid: {columns: 2, gap: 'md'},
    Separator: {orientation: 'horizontal'}, Collapsible: {title: 'Review notes', defaultOpen: true},
  },
  Navigation: {
    Tabs: {tabs: views, value: 'overview'},
    Accordion: {items: [{title: 'Build artifacts', content: 'The report and original files are available to reviewers.'}]},
    Carousel: {items: [{title: 'Design review', description: 'Screens ready for feedback'}, {title: 'Implementation', description: 'Changes in progress'},
      {title: 'Testing', description: 'Verify the changes'}, {title: 'Release', description: 'Publish the approved build'}]},
    Link: {label: 'View the report', href: '#ui-root'}, Pagination: {totalPages: 6, page: 2},
  },
  Content: {
    Heading: {text: 'Research findings', level: 'h2'}, Text: {text: 'Three interviews are ready for review.'},
    Image: {src: '../icon.png', alt: 'Berry', width: 80, height: 80}, Avatar: {name: 'Alex Kim', size: 'lg'},
    Table: {columns: ['Review', 'Owner'], rows: [['Accessibility', 'Alex'], ['Content', 'Jo']]},
    Badge: {text: 'Reviewed'}, Tooltip: {text: 'Processing time', content: 'Elapsed time since this run started'},
    Popover: {trigger: 'Review details', content: 'Updated by the design team'},
  },
  Inputs: {
    Input: {name: 'title', label: 'Task title', placeholder: 'Add a title'},
    Textarea: {name: 'notes', label: 'Review notes', placeholder: 'What changed?'},
    Select: {name: 'priority', label: 'Priority', options: ['Normal', 'High'], value: 'Normal'},
    Radio: {name: 'visibility', label: 'Visibility', options: ['Team', 'Private'], value: 'Team'},
    Checkbox: {name: 'reviewed', label: 'Reviewed by the team', checked: true},
    Switch: {name: 'notify', label: 'Email notifications', checked: true},
    Slider: {label: 'Confidence', min: 0, max: 100, value: 75},
  },
  Actions: {
    Button: {label: 'Approve changes'}, DropdownMenu: {label: 'Change view', items: views, value: 'overview'},
    Toggle: {label: 'Pin to overview', pressed: true}, ToggleGroup: {items: views, value: 'overview'},
    ButtonGroup: {buttons: views, selected: 'overview'},
  },
  Feedback: {
    Progress: {label: 'Processing files', value: 68, max: 100}, Spinner: {label: 'Loading report'},
    Alert: {title: 'Review complete', message: 'The findings are ready to share.', type: 'success'},
    Skeleton: {width: '180px', height: '24px'},
    Dialog: {title: 'Share review', description: 'Share the latest findings with your team.', openPath: '/open'},
    Drawer: {title: 'Activity', description: 'Changes from this review', openPath: '/open'},
  },
  Resources: {
    Package: {target: {package: 'Example', revision: '1'}}, Authorization: {target: {resource: 'Mail'}},
    Setting: {id: 'notifications'}, Connector: {applicationId: 'Calendar'},
    ReferenceChip: {title: 'Design review', detail: 'Session', reference: {kind: 'session', id: 'review'}},
  },
}

export function specimen(type, props) {
  const main = {type, props: {...props}}, elements = {main}, state = {}
  const children = ['main']
  const press = (statePath, value) => ({press: {action: 'setState', params: {statePath, value}}})
  const field = {Input: 'value', Textarea: 'value', Select: 'value', Radio: 'value', Switch: 'checked',
    Checkbox: 'checked', Slider: 'value', Toggle: 'pressed', ToggleGroup: 'value', ButtonGroup: 'selected',
    Tabs: 'value', DropdownMenu: 'value', Pagination: 'page'}[type]
  if (field) {
    state[field] = props[field] ?? ''
    main.props[field] = {$bindState: '/' + field}
  }
  if (['Stack', 'Grid', 'Collapsible'].includes(type)) {
    main.children = ['first', 'second']
    elements.first = {type: 'Badge', props: {text: 'Design'}}
    elements.second = {type: 'Badge', props: {text: 'Engineering', variant: 'secondary'}}
  }
  if (type === 'Tabs' || type === 'DropdownMenu' || type === 'ButtonGroup') {
    for (const [id, text] of [['overview', 'Two changes are ready for review.'], ['activity', 'Alex submitted the latest revision.']]) {
      elements[id] = {type: 'Text', props: {text}, visible: {$state: '/' + field, eq: id}}
      children.push(id)
    }
  }
  if (type === 'Link' || type === 'Button') {
    state.done = false
    main.on = press('/done', true)
    if (type === 'Button') main.props.disabled = {$state: '/done'}
    elements.result = {type: 'Text', props: {text: type === 'Button' ? 'Changes approved.' : 'Release report · All four checks passed.'},
      visible: {$state: '/done', eq: true}}
    children.push('result')
  }
  if (props.openPath) {
    state.open = false
    elements.open = {type: 'Button', props: {label: 'Open ' + type.toLowerCase()}, on: press(props.openPath, true)}
    elements.done = {type: 'Button', props: {label: 'Done'}, on: press(props.openPath, false)}
    main.children = ['done']
    children.unshift('open')
  }
  if (children.length === 1) return {root: 'main', elements, state}
  elements.example = {type: 'Stack', props: {gap: 'md'}, children}
  return {root: 'example', elements, state}
}
