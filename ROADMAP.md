# Roadmap

## MVP

### CLI

- [ ] Comando global `nodegarden` + alias `ndgdn`
- [ ] Escaneia projeto via git usando `simple-git` (respeita .gitignore)
- [ ] Porta automática a partir de 3042 (encontra próxima livre)
- [ ] Auto-open browser
- [ ] Argumento opcional de subdiretório (`ndgdn node-garden`)

### Visualização 3D

- [ ] Cena 3D (stars, lights, câmera, OrbitControls)
- [ ] Modelo átomo (núcleo + orbitais + placas billboard)
- [ ] Física force layout com auto-freeze
- [ ] Sistema de ícones com herança
- [ ] Revelação progressiva em lotes
- [ ] Instruções progressivas

### Git integration

- [ ] Branch selector em tempo real (troca sem reload)
- [ ] Diff visual entre branches (estrutura de arquivos + deps do package.json)
- [ ] Timeline horizontal do projeto via histórico do git (clicar commit → estrutura naquele ponto)
- [ ] Ler arquivos do projeto via git (blob/tree)

### Library

- [ ] `createGardenServer({ projectPath })` — sobe server com dados do projeto
- [ ] `<Garden projectData={projectData} />` — componente React reutilizável
- [ ] Componentes 3D extraídos para pacote independente

### Extras

- [ ] Exportar vídeo via ffmpeg
- [ ] Exportar screenshot
- [ ] Modo apresentação (auto-rotate + câmera cinematográfica)

### Dogfooding

- [ ] node-garden visualiza a si mesmo via CLI
