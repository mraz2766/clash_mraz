// The editor with only the languages this app edits: YAML profiles, JavaScript
// scripts and CSS injection. The package root also bundles about 80 more
// languages plus the HTML and JSON workers.
import 'monaco-editor/features/register.all'
import 'monaco-editor/languages/definitions/css/register'
import 'monaco-editor/languages/definitions/javascript/register'
import 'monaco-editor/languages/definitions/yaml/register'
import 'monaco-editor/languages/features/css/register'

export * from 'monaco-editor/editor/editor.api'
export * as typescript from 'monaco-editor/languages/features/typescript/register'
