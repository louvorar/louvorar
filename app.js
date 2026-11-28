// 1. COLOQUE SUAS CHAVES REAIS DO FIREBASE AQUI
const firebaseConfig = {
  apiKey: "AIzaSyBctoENUqGBMTBVIuAEOr-zyMCK4-fLi5U", // Usaremos essa mesma API Key para o Google Drive
  authDomain: "louvor-angra-dos-reis.firebaseapp.com",
  projectId: "louvor-angra-dos-reis",
  storageBucket: "louvor-angra-dos-reis.firebasestorage.app",
  messagingSenderId: "613690121412",
  appId: "1:613690121412:web:be62972614043421723d91"
};

// Configurações do Google Cloud para o Drive
const GOOGLE_CLIENT_ID = "613690121412-bek74ig2s5dh15uglun47j2o9c4manlb.apps.googleusercontent.com";
const GOOGLE_API_KEY = "AIzaSyBctoENUqGBMTBVIuAEOr-zyMCK4-fLi5U";
let googleAccessToken = null;

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Variáveis de Controle
let idMembroEditando = null;
let idEventoEditando = null; 
let meuNivelAcesso = "visitante";
let meuGrupoLocal = "nenhum";
let abaMembrosAtual = "locais"; 
let estruturaAtual = {}; 
let pessoasAlocadas = []; 
let disponiveisEvento = []; 
let funcaoSelecionando = "";

// 2. LÓGICA DE LOGIN E PERMISSÕES
function fazerLogin() {
    const email = document.getElementById('email').value;
    const senha = document.getElementById('senha').value;
    const msgErro = document.getElementById('mensagem-erro');

    auth.signInWithEmailAndPassword(email, senha)
        .then((userCredential) => {
            msgErro.innerText = "";
            verificarPermissoes(userCredential.user.email);
        })
        .catch((error) => {
            msgErro.innerText = "Erro: " + error.message;
        });
}

function verificarPermissoes(emailLogado) {
    db.collection('usuarios').doc(emailLogado).get().then((doc) => {
        if (doc.exists) {
            const dados = doc.data();
            meuNivelAcesso = dados.nivel; 
            meuGrupoLocal = dados.grupoLocal; 
            
            document.getElementById('btn-add-membro').style.display = "block";
            
            if (meuNivelAcesso === 'admin') {
                document.getElementById('aba-btn-usuarios').classList.remove('escondido');
            }
        } else {
            meuNivelAcesso = "visitante";
        }

        document.getElementById('tela-login').classList.add('escondido');
        document.getElementById('painel-principal').classList.remove('escondido');
        carregarMembros();
    });
}

function fazerLogout() {
    auth.signOut().then(() => {
        document.getElementById('painel-principal').classList.add('escondido');
        document.getElementById('tela-login').classList.remove('escondido');
        document.getElementById('email').value = "";
        document.getElementById('senha').value = "";
        document.getElementById('aba-btn-usuarios').classList.add('escondido');
        meuNivelAcesso = "visitante";
    });
}

auth.onAuthStateChanged((user) => {
    if (user) {
        verificarPermissoes(user.email);
    } else {
        document.getElementById('tela-login').classList.remove('escondido');
        document.getElementById('painel-principal').classList.add('escondido');
    }
});

// 3. LÓGICA DAS SUB-ABAS DE MEMBROS
function mudarSubAba(aba) {
    abaMembrosAtual = aba;
    document.getElementById('sub-aba-locais').classList.remove('ativa');
    document.getElementById('sub-aba-area').classList.remove('ativa');
    
    if (aba === 'locais') {
        document.getElementById('sub-aba-locais').classList.add('ativa');
    } else {
        document.getElementById('sub-aba-area').classList.add('ativa');
    }
    carregarMembros();
}

// 4. BUSCAR E RENDERIZAR MEMBROS
function carregarMembros() {
    const tabela = document.getElementById('corpo-tabela-membros');
    tabela.innerHTML = "<tr><td colspan='5' style='text-align:center;'>Buscando dados...</td></tr>";
    
    db.collection('membros').get().then((querySnapshot) => {
        tabela.innerHTML = ""; 
        let contador = 0;

        querySnapshot.forEach((doc) => {
            const membro = doc.data();
            if (abaMembrosAtual === 'area' && !membro.ehGrupoArea) return;

            contador++;
            const tr = document.createElement('tr');
            const funcoes = membro.funcoes ? membro.funcoes.join(', ') : '';
            const isArea = membro.ehGrupoArea ? "Sim" : "Não";

            let botoesAcao = "";
            if (meuNivelAcesso === 'admin' || (meuNivelAcesso === 'lider' && meuGrupoLocal === membro.grupoLocal)) {
                botoesAcao = `
                    <button onclick="prepararEdicao('${doc.id}')" style="cursor:pointer; border:none; background:none; font-size:16px;">✏️</button>
                    <button onclick="excluirMembro('${doc.id}', '${membro.nome}')" style="cursor:pointer; border:none; background:none; font-size:16px;">🗑️</button>
                `;
            } else {
                botoesAcao = `<span style="font-size:12px; color:#888;">Sem permissão</span>`;
            }

            tr.innerHTML = `
                <td>${membro.nome}</td>
                <td>${membro.grupoLocal}</td>
                <td>${funcoes}</td>
                <td>${isArea}</td>
                <td style="white-space: nowrap;">${botoesAcao}</td>
            `;
            tabela.appendChild(tr);
        });

        if (contador === 0) {
            tabela.innerHTML = "<tr><td colspan='5' style='text-align:center;'>Nenhum membro encontrado nesta aba.</td></tr>";
        }
    }).catch((error) => {
        console.error("Erro ao buscar membros: ", error);
        tabela.innerHTML = "<tr><td colspan='5' style='color:red; text-align:center;'>Erro ao carregar os dados.</td></tr>";
    });
}

// 5. LÓGICA DO MODAL DE MEMBROS
function abrirModal() {
    idMembroEditando = null;
    document.getElementById('titulo-modal-membro').innerText = "Cadastrar Novo Membro";
    document.getElementById('membro-nome').value = "";
    document.getElementById('membro-funcoes').value = "";
    document.getElementById('membro-area').checked = false;
    document.getElementById('modal-membro').classList.remove('escondido');
}

function fecharModal() {
    document.getElementById('modal-membro').classList.add('escondido');
}

function salvarMembro() {
    const nome = document.getElementById('membro-nome').value;
    const grupoLocal = document.getElementById('membro-grupo').value;
    const funcoesTexto = document.getElementById('membro-funcoes').value;
    const ehGrupoArea = document.getElementById('membro-area').checked;

    if (!nome || !funcoesTexto) { alert("Preencha nome e funções."); return; }
    const funcoesArray = funcoesTexto.split(',').map(f => f.trim());
    const dadosMembro = { nome, grupoLocal, funcoes: funcoesArray, ehGrupoArea };

    if (idMembroEditando) {
        db.collection('membros').doc(idMembroEditando).update(dadosMembro).then(() => {
            alert("Membro atualizado!"); fecharModal(); carregarMembros();
        }).catch((error) => console.error("Erro ao atualizar: ", error));
    } else {
        db.collection('membros').add(dadosMembro).then(() => {
            alert("Membro cadastrado!"); fecharModal(); carregarMembros();
        }).catch((error) => console.error("Erro ao cadastrar: ", error));
    }
}

function prepararEdicao(id) {
    idMembroEditando = id;
    db.collection('membros').doc(id).get().then((doc) => {
        if (doc.exists) {
            const membro = doc.data();
            document.getElementById('titulo-modal-membro').innerText = "Editar Membro";
            document.getElementById('membro-nome').value = membro.nome;
            document.getElementById('membro-grupo').value = membro.grupoLocal;
            document.getElementById('membro-funcoes').value = membro.funcoes ? membro.funcoes.join(', ') : '';
            document.getElementById('membro-area').checked = membro.ehGrupoArea;
            document.getElementById('modal-membro').classList.remove('escondido');
        }
    });
}

function excluirMembro(id, nome) {
    if (confirm(`Excluir ${nome}? Essa ação não pode ser desfeita.`)) {
        db.collection('membros').doc(id).delete().then(() => {
            alert("Excluído!"); carregarMembros();
        }).catch((error) => console.error("Erro ao excluir: ", error));
    }
}

// 6. CONTROLE DE ABAS DO MENU PRINCIPAL
function mostrarAba(aba) {
    document.getElementById('conteudo-membros').classList.add('escondido');
    document.getElementById('conteudo-eventos').classList.add('escondido');
    document.getElementById('conteudo-estrutura').classList.add('escondido');
    document.getElementById('conteudo-usuarios').classList.add('escondido');
    
    document.getElementById('aba-btn-membros').classList.remove('aba-ativa');
    document.getElementById('aba-btn-eventos').classList.remove('aba-ativa');
    document.getElementById('aba-btn-estrutura').classList.remove('aba-ativa');
    document.getElementById('aba-btn-usuarios').classList.remove('aba-ativa');

    if (aba === 'membros') {
        document.getElementById('conteudo-membros').classList.remove('escondido');
        document.getElementById('aba-btn-membros').classList.add('aba-ativa');
        carregarMembros();
    } else if (aba === 'eventos') {
        document.getElementById('conteudo-eventos').classList.remove('escondido');
        document.getElementById('aba-btn-eventos').classList.add('aba-ativa');
        carregarEventos();
    } else if (aba === 'estrutura') {
        document.getElementById('conteudo-estrutura').classList.remove('escondido');
        document.getElementById('aba-btn-estrutura').classList.add('aba-ativa');
        carregarSelectEventos();
    } else if (aba === 'usuarios') {
        document.getElementById('conteudo-usuarios').classList.remove('escondido');
        document.getElementById('aba-btn-usuarios').classList.add('aba-ativa');
        carregarUsuarios();
    }
}

// 7. LÓGICA DE EVENTOS
function abrirModalEvento(id = null) {
    idEventoEditando = id;
    document.getElementById('evento-titulo').value = "";
    document.getElementById('evento-data').value = "";
    document.getElementById('evento-prazo').value = "";
    const tituloModal = document.querySelector('#modal-evento h3');

    if (id) {
        tituloModal.innerText = "Editar Evento";
        db.collection('eventos').doc(id).get().then(doc => {
            if (doc.exists) {
                const ev = doc.data();
                document.getElementById('evento-titulo').value = ev.titulo;
                document.getElementById('evento-data').value = ev.data;
                document.getElementById('evento-prazo').value = ev.prazo;
            }
        });
    } else {
        tituloModal.innerText = "Novo Evento";
    }
    document.getElementById('modal-evento').classList.remove('escondido');
}

function fecharModalEvento() {
    document.getElementById('modal-evento').classList.add('escondido');
    idEventoEditando = null;
}

function salvarEvento() {
    const titulo = document.getElementById('evento-titulo').value;
    const data = document.getElementById('evento-data').value;
    const prazo = document.getElementById('evento-prazo').value;

    if (!titulo || !data || !prazo) { alert("Preencha todos os campos do evento."); return; }

    const dadosEvento = {
        titulo: titulo, data: data, prazo: prazo,
        criadorEmail: auth.currentUser ? auth.currentUser.email : "desconhecido"
    };

    if (idEventoEditando) {
        db.collection('eventos').doc(idEventoEditando).update(dadosEvento).then(() => {
            alert("Evento atualizado!"); fecharModalEvento(); carregarEventos();
        }).catch((error) => console.error("Erro ao atualizar evento: ", error));
    } else {
        db.collection('eventos').add(dadosEvento).then(() => {
            alert("Evento criado!"); fecharModalEvento(); carregarEventos();
        }).catch((error) => console.error("Erro ao criar evento: ", error));
    }
}

function excluirEvento(id, titulo) {
    if (confirm(`Excluir o evento "${titulo}"?`)) {
        db.collection('eventos').doc(id).delete().then(() => {
            alert("Evento excluído!"); carregarEventos();
        }).catch((error) => console.error("Erro ao excluir evento: ", error));
    }
}

function carregarEventos() {
    const tabela = document.getElementById('corpo-tabela-eventos');
    tabela.innerHTML = "<tr><td colspan='4' style='text-align:center;'>Buscando eventos...</td></tr>";

    db.collection('eventos').orderBy('data', 'desc').get().then((querySnapshot) => {
        tabela.innerHTML = "";
        if (querySnapshot.empty) {
            tabela.innerHTML = "<tr><td colspan='4' style='text-align:center;'>Nenhum evento criado ainda.</td></tr>";
            return;
        }

        const emailUsuario = auth.currentUser ? auth.currentUser.email : "";

        querySnapshot.forEach((doc) => {
            const evento = doc.data();
            const dataFormatada = evento.data.split('-').reverse().join('/');
            let prazoFormatado = evento.prazo.replace('T', ' '); 
            if (prazoFormatado) {
                const partes = prazoFormatado.split(' ')[0].split('-');
                prazoFormatado = `${partes[2]}/${partes[1]}/${partes[0]} às ${prazoFormatado.split(' ')[1]}`;
            }
            const linkPublico = window.location.origin + window.location.pathname.replace('index.html', '') + 'disponibilidade.html?evento=' + doc.id;

            let botoesAcao = `<button onclick="copiarLink('${linkPublico}')" style="background:#4CAF50; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; margin-right: 5px;">Copiar Link</button>`;
            
            if (meuNivelAcesso === 'admin' || evento.criadorEmail === emailUsuario) {
                botoesAcao += `
                    <button onclick="abrirModalEvento('${doc.id}')" style="cursor:pointer; border:none; background:none; font-size:16px; margin-right: 5px;">✏️</button>
                    <button onclick="excluirEvento('${doc.id}', '${evento.titulo}')" style="cursor:pointer; border:none; background:none; font-size:16px;">🗑️</button>
                `;
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${evento.titulo}</td>
                <td>${dataFormatada}</td>
                <td>${prazoFormatado}</td>
                <td style="white-space: nowrap;">${botoesAcao}</td>
            `;
            tabela.appendChild(tr);
        });
    }).catch((error) => {
        console.error("Erro ao buscar eventos: ", error);
        tabela.innerHTML = "<tr><td colspan='4' style='color:red; text-align:center;'>Erro ao carregar eventos.</td></tr>";
    });
}

function copiarLink(texto) {
    const textArea = document.createElement("textarea");
    textArea.value = texto;
    document.body.appendChild(textArea);
    textArea.select();
    try {
        document.execCommand('copy');
        alert("Link copiado! Já pode colar no WhatsApp.");
    } catch (err) {
        prompt("Copie o link manualmente:", texto);
    }
    document.body.removeChild(textArea);
}

// 8. LÓGICA DA ESTRUTURA
function carregarSelectEventos() {
    const select = document.getElementById('select-evento-estrutura');
    select.innerHTML = "<option value=''>Selecione...</option>";
    
    db.collection('eventos').orderBy('data', 'desc').get().then(snapshot => {
        snapshot.forEach(doc => {
            const ev = doc.data();
            select.innerHTML += `<option value="${doc.id}">${ev.titulo} (${ev.data.split('-').reverse().join('/')})</option>`;
        });
    });
}

function carregarEstrutura() {
    const idEvento = document.getElementById('select-evento-estrutura').value;
    if (!idEvento) return;

    estruturaAtual = {};
    pessoasAlocadas = [];
    disponiveisEvento = [];
    
    document.getElementById('lista-disponiveis').innerHTML = "Buscando disponíveis...";

    db.collection('disponibilidades').where('idEvento', '==', idEvento).where('status', '==', 'Disponível').get()
    .then(snapshot => {
        let promises = [];
        snapshot.forEach(docResp => {
            const resp = docResp.data();
            promises.push(db.collection('membros').doc(resp.idMembro).get().then(docMembro => {
                if (docMembro.exists) {
                    const m = docMembro.data();
                    disponiveisEvento.push({ id: docMembro.id, nome: m.nome, funcoes: m.funcoes || [], obs: resp.observacao });
                }
            }));
        });
        return Promise.all(promises);
    }).then(() => {
        return db.collection('estruturas').doc(idEvento).get();
    }).then(docEstrutura => {
        if (docEstrutura.exists) {
            estruturaAtual = docEstrutura.data();
            for (let func in estruturaAtual) {
                if (estruturaAtual[func] && Array.isArray(estruturaAtual[func])) {
                    estruturaAtual[func].forEach(p => {
                        if(p && p.id && !p.id.startsWith('convidado_')) pessoasAlocadas.push(p.id);
                    });
                }
            }
        }
        desenharTabelaExcel();
        desenharPoolDisponiveis();
    }).catch(err => {
        console.error(err);
        document.getElementById('lista-disponiveis').innerHTML = "Erro ao carregar.";
    });
}

function desenharTabelaExcel() {
    const container = document.querySelector('.area-tabela-estrutura');
    
    const renderCelula = (func, index) => {
        const p = estruturaAtual[func] && estruturaAtual[func][index];
        if (!p) {
            return `<div onclick="abrirModalSelecao('${func}')" style="min-height:25px; width:100%; cursor:pointer; background: #fff;"></div>`;
        }
        return `<div style="display:flex; justify-content:space-between; align-items:center; width: 100%; background: #fff;">
                    <span style="font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.nome}</span>
                    <span onclick="removerAlocado('${func}', '${p.id}', ${index})" style="cursor:pointer; color:red; font-weight:bold; padding: 0 5px; font-size: 16px; display: inline-block;" class="btn-remover-pdf">×</span>
                </div>`;
    };

    const getMic = (func, index) => {
         return estruturaAtual['Mic_' + func] && estruturaAtual['Mic_' + func][index] ? estruturaAtual['Mic_' + func][index].nome : "";
    };

    const qtdSop = (estruturaAtual['Soprano'] || []).length;
    const qtdCon = (estruturaAtual['Contralto'] || []).length;
    const qtdTen = (estruturaAtual['Tenor'] || []).length;
    const qtdBai = (estruturaAtual['Baixo'] || []).length;
    
    const maxVozes = Math.max(qtdSop, qtdCon, qtdTen, qtdBai, 3);

    let html = `
    <table class="tabela-visual-excel">
        <thead>
            <tr>
                <th colspan="2" class="cab-verde">SOPRANO</th>
                <th colspan="2" class="cab-verde">CONTRALTO</th>
                <th colspan="2" class="cab-verde">TENOR</th>
                <th colspan="2" class="cab-verde">BAIXO</th>
            </tr>
            <tr>
                <th class="cab-verde" style="width: 40px;">MIC</th>
                <th class="cab-verde">Nome</th>
                <th class="cab-verde" style="width: 40px;">MIC</th>
                <th class="cab-verde">Nome</th>
                <th class="cab-verde" style="width: 40px;">MIC</th>
                <th class="cab-verde">Nome</th>
                <th class="cab-verde" style="width: 40px;">MIC</th>
                <th class="cab-verde">Nome</th>
            </tr>
        </thead>
        <tbody>
    `;

    for (let i = 0; i < maxVozes; i++) {
        html += `<tr>`;
        
        html += `<td class="celula-mic" contenteditable="true" onblur="salvarMic(this.innerText, 'Soprano', ${i})" style="background:#fafafa; font-size:11px; text-align:center;">${getMic('Soprano', i)}</td>`;
        html += `<td class="celula-nome">${renderCelula('Soprano', i)}</td>`;
        
        html += `<td class="celula-mic" contenteditable="true" onblur="salvarMic(this.innerText, 'Contralto', ${i})" style="background:#fafafa; font-size:11px; text-align:center;">${getMic('Contralto', i)}</td>`;
        html += `<td class="celula-nome">${renderCelula('Contralto', i)}</td>`;
        
        html += `<td class="celula-mic" contenteditable="true" onblur="salvarMic(this.innerText, 'Tenor', ${i})" style="background:#fafafa; font-size:11px; text-align:center;">${getMic('Tenor', i)}</td>`;
        html += `<td class="celula-nome">${renderCelula('Tenor', i)}</td>`;
        
        html += `<td class="celula-mic" contenteditable="true" onblur="salvarMic(this.innerText, 'Baixo', ${i})" style="background:#fafafa; font-size:11px; text-align:center;">${getMic('Baixo', i)}</td>`;
        html += `<td class="celula-nome">${renderCelula('Baixo', i)}</td>`;
        
        html += `</tr>`;
    }

    html += `<tr><td colspan="8" style="background:#333; height: 5px; padding:0; border:none;"></td></tr>`;

    const todosInstrumentos = [
        { nome: 'Teclado', tipo: 'Base' }, { nome: 'Clarinete', tipo: 'Sopro' },
        { nome: 'Bateria', tipo: 'Base' }, { nome: 'Flauta', tipo: 'Sopro' },
        { nome: 'Baixo Elétrico', tipo: 'Base' }, { nome: 'Sax', tipo: 'Sopro' },
        { nome: 'Violão', tipo: 'Base' }, { nome: 'Trompete', tipo: 'Sopro' },
        { nome: 'Guitarra', tipo: 'Base' }, { nome: 'Violino', tipo: 'Cordas' }
    ];

    for (let i = 0; i < todosInstrumentos.length; i += 2) {
        const inst1 = todosInstrumentos[i];
        const inst2 = todosInstrumentos[i+1];
        
        html += `<tr>`;
        html += `<td class="cab-azul" style="width: 50px; font-size: 9px; font-weight:bold;">${inst1.tipo}</td>`;
        html += `<td class="cab-azul" style="font-weight:bold; font-size:10px; text-align:right;">${inst1.nome}</td>`;
        html += `<td colspan="2" class="celula-nome">${renderCelula(inst1.nome, 0)}</td>`;
        
        if (inst2) {
            html += `<td class="cab-azul" style="width: 50px; font-size: 9px; font-weight:bold;">${inst2.tipo}</td>`;
            html += `<td class="cab-azul" style="font-weight:bold; font-size:10px; text-align:right;">${inst2.nome}</td>`;
            html += `<td colspan="2" class="celula-nome">${renderCelula(inst2.nome, 0)}</td>`;
        } else {
            html += `<td colspan="4"></td>`;
        }
        html += `</tr>`;
    }

    html += `
        <tr>
            <td colspan="2" class="cab-vermelho" style="text-align:left; font-weight:bold; padding-left:10px;">REGÊNCIA:</td>
            <td colspan="6" class="celula-nome" style="background:#ffcccc;">${renderCelula('Regência', 0)}</td>
        </tr>
    `;
    html += `</tbody></table>`;
    container.innerHTML = html;
}

function desenharPoolDisponiveis() {
    const pool = document.getElementById('lista-disponiveis');
    const restantes = disponiveisEvento.filter(p => !pessoasAlocadas.includes(p.id));
    
    pool.innerHTML = "";
    if (restantes.length === 0) {
        pool.innerHTML = "Todos os disponíveis já foram alocados!";
    } else {
        restantes.forEach(p => {
            const obsIcon = p.obs ? `<br><small style="color:#d9534f;">⚠️ ${p.obs}</small>` : '';
            pool.innerHTML += `
                <div class="item-disponivel" onclick="alocarPeloPool('${p.id}')">
                    <strong>${p.nome}</strong><br>
                    <small>${p.funcoes.join(', ')}</small>
                    ${obsIcon}
                </div>`;
        });
    }
}

function alocarPeloPool(id) {
    const pessoa = disponiveisEvento.find(p => p.id === id);
    if(!pessoa) return;
    
    if (pessoa.funcoes.length === 1) {
        alocarPessoa(pessoa.funcoes[0], pessoa);
    } else {
        let msg = `Em qual função você quer alocar ${pessoa.nome}?\n\n`;
        pessoa.funcoes.forEach((f, i) => { msg += `${i+1}. ${f}\n`; });
        
        const escolha = prompt(msg);
        if(escolha) {
            const func = pessoa.funcoes[parseInt(escolha)-1];
            if(func) alocarPessoa(func, pessoa);
        }
    }
}

function alocarPessoa(funcao, pessoa) {
    if (!estruturaAtual[funcao]) estruturaAtual[funcao] = [];
    if (funcao === 'Regência' && estruturaAtual[funcao].length > 0) {
        alert("Já existe um regente alocado.");
        return;
    }
    estruturaAtual[funcao].push({ id: pessoa.id, nome: pessoa.nome });
    pessoasAlocadas.push(pessoa.id);
    desenharTabelaExcel();
    desenharPoolDisponiveis();
}

function abrirModalSelecao(funcao) {
    funcaoSelecionando = funcao;
    const filtrados = disponiveisEvento.filter(p => !pessoasAlocadas.includes(p.id) && p.funcoes.includes(funcao));

    if (filtrados.length === 0) {
        alert(`Não há ninguém mais disponível para ${funcao}.`);
        return;
    }

    document.getElementById('titulo-selecao').innerText = `Adicionar em ${funcao}`;
    const container = document.getElementById('lista-checkbox-selecao');
    container.innerHTML = "";

    filtrados.forEach((p) => {
        const obs = p.obs ? ` ⚠️ (${p.obs})` : '';
        container.innerHTML += `
            <label style="display:flex; align-items:center; padding:10px; border-bottom:1px solid #eee; cursor:pointer;">
                <input type="checkbox" value="${p.id}" style="width:20px; height:20px; margin-right:10px;">
                <span><strong>${p.nome}</strong> <small>${obs}</small></span>
            </label>
        `;
    });

    document.getElementById('modal-selecao').classList.remove('escondido');
}

function fecharModalSelecao() {
    document.getElementById('modal-selecao').classList.add('escondido');
}

function confirmarSelecaoMultipla() {
    const checkboxes = document.querySelectorAll('#lista-checkbox-selecao input[type="checkbox"]:checked');
    
    if (checkboxes.length === 0) {
        alert("Selecione pelo menos uma pessoa.");
        return;
    }

    if (funcaoSelecionando === 'Regência' && checkboxes.length > 1) {
        alert("Você só pode escalar 1 regente.");
        return;
    }

    if (!estruturaAtual[funcaoSelecionando]) estruturaAtual[funcaoSelecionando] = [];

    checkboxes.forEach(cb => {
        const id = cb.value;
        const pessoa = disponiveisEvento.find(p => p.id === id);
        if (pessoa) {
            estruturaAtual[funcaoSelecionando].push({ id: pessoa.id, nome: pessoa.nome });
            pessoasAlocadas.push(pessoa.id);
        }
    });

    fecharModalSelecao();
    desenharTabelaExcel();
    desenharPoolDisponiveis();
}

function salvarMic(valor, funcao, index) {
    if(!estruturaAtual['Mic_' + funcao]) estruturaAtual['Mic_' + funcao] = [];
    estruturaAtual['Mic_' + funcao][index] = { nome: valor };
}

function removerAlocado(funcao, idPessoa, index) {
    if (estruturaAtual[funcao] && estruturaAtual[funcao][index]) {
        estruturaAtual[funcao][index] = null; 
        estruturaAtual[funcao] = estruturaAtual[funcao].filter(p => p !== null);
    }
    if (idPessoa && !idPessoa.startsWith('convidado_')) {
        pessoasAlocadas = pessoasAlocadas.filter(id => id !== idPessoa);
    }
    desenharTabelaExcel();
    desenharPoolDisponiveis();
}

function salvarEstrutura() {
    const idEvento = document.getElementById('select-evento-estrutura').value;
    if (!idEvento) return;

    db.collection('estruturas').doc(idEvento).set(estruturaAtual).then(() => {
        alert("Estrutura salva com sucesso!");
    }).catch(err => {
        console.error(err);
        alert("Erro ao salvar.");
    });
}

function adicionarConvidadoManual() {
    if (!funcaoSelecionando) return;
    const nomeConvidado = prompt("Digite o nome do convidado:");
    if (!nomeConvidado) return;

    if (!estruturaAtual[funcaoSelecionando]) estruturaAtual[funcaoSelecionando] = [];
    const idFake = 'convidado_' + Date.now();
    estruturaAtual[funcaoSelecionando].push({ id: idFake, nome: nomeConvidado });
    
    fecharModalSelecao();
    desenharTabelaExcel();
}

// 9. LÓGICA DE GERENCIAMENTO DE USUÁRIOS
function abrirModalUsuario() {
    document.getElementById('user-nome').value = "";
    document.getElementById('user-email').value = "";
    document.getElementById('user-senha').value = "";
    document.getElementById('user-nivel').value = "lider";
    document.getElementById('modal-usuario').classList.remove('escondido');
}

function fecharModalUsuario() {
    document.getElementById('modal-usuario').classList.add('escondido');
}

function salvarUsuario() {
    const nome = document.getElementById('user-nome').value;
    const email = document.getElementById('user-email').value;
    const senha = document.getElementById('user-senha').value;
    let nivel = document.getElementById('user-nivel').value; 
    const grupo = document.getElementById('user-grupo').value;

    if (!nome || !email || !senha) { alert("Preencha todos os campos."); return; }
    if (senha.length < 6) { alert("A senha deve ter no mínimo 6 caracteres."); return; }

    let nivelBanco = (nivel === 'admin' || nivel === 'admin_lider') ? 'admin' : 'lider';
    let ehLiderLocal = (nivel === 'lider' || nivel === 'admin_lider');

    const secondaryApp = firebase.initializeApp(firebaseConfig, "Secondary");
    const secondaryAuth = secondaryApp.auth();

    secondaryAuth.createUserWithEmailAndPassword(email, senha)
        .then((userCredential) => {
            return db.collection('usuarios').doc(email).set({
                nome: nome,
                nivel: nivelBanco,
                ehLiderLocal: ehLiderLocal,
                grupoLocal: grupo
            });
        })
        .then(() => {
            secondaryAuth.signOut();
            alert("Acesso criado com sucesso! O usuário já pode logar.");
            fecharModalUsuario();
            carregarUsuarios();
        })
        .catch((error) => {
            console.error("Erro ao criar usuário:", error);
            alert("Erro ao criar usuário: " + error.message);
            secondaryAuth.signOut();
        });
}

function carregarUsuarios() {
    const tabela = document.getElementById('corpo-tabela-usuarios');
    tabela.innerHTML = "<tr><td colspan='5' style='text-align:center;'>Buscando usuários...</td></tr>";

    db.collection('usuarios').get().then((querySnapshot) => {
        tabela.innerHTML = "";
        if (querySnapshot.empty) {
            tabela.innerHTML = "<tr><td colspan='5' style='text-align:center;'>Nenhum usuário cadastrado.</td></tr>";
            return;
        }

        querySnapshot.forEach((doc) => {
            const user = doc.data();
            const nivelTexto = user.nivel === 'admin' ? 'Administrador' : 'Líder Local';
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${user.nome || 'Sem nome'}</td>
                <td>${doc.id}</td>
                <td>${nivelTexto}</td>
                <td>${user.grupoLocal}</td>
                <td><button onclick="removerUsuario('${doc.id}')" style="cursor:pointer; border:none; background:none; font-size:16px;">🗑️</button></td>
            `;
            tabela.appendChild(tr);
        });
    }).catch((error) => {
        console.error("Erro ao buscar usuários: ", error);
        tabela.innerHTML = "<tr><td colspan='5' style='color:red; text-align:center;'>Erro ao carregar usuários.</td></tr>";
    });
}

function removerUsuario(email) {
    if (confirm(`Remover o acesso de ${email}?`)) {
        db.collection('usuarios').doc(email).delete().then(() => {
            alert("Acesso removido do sistema!");
            carregarUsuarios();
        }).catch((error) => {
            console.error("Erro ao remover usuário: ", error);
            alert("Erro ao remover acesso.");
        });
    }
}

// ==========================================
// 10. NOVA FUNCIONALIDADE: GERAR PDF E DRIVE
// ==========================================

// 10.1 GERAÇÃO BÁSICA (Tabela para PDF)
async function gerarPDF() {
    const idEvento = document.getElementById('select-evento-estrutura').value;
    if (!idEvento) {
        alert("Selecione um evento primeiro.");
        return;
    }

    // Esconde os botões de remover (X) temporariamente para não aparecerem no PDF
    const botoesX = document.querySelectorAll('.btn-remover-pdf');
    botoesX.forEach(btn => btn.style.display = 'none');

    const elemento = document.getElementById('area-tabela-para-pdf');
    
    // Configurações do html2pdf (modo paisagem)
    const opt = {
        margin:       10,
        filename:     'Estrutura_Temporaria.pdf',
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    try {
        // Gera o PDF em formato de ArrayBuffer (memória)
        const pdfBlob = await html2pdf().set(opt).from(elemento).outputPdf('blob');
        
        // Pergunta se quer anexar partituras
        const anexar = confirm("PDF da tabela gerado!\n\nDeseja anexar partituras do Google Drive a este PDF?");
        
        if (anexar) {
            // Fluxo com Google Drive
            await iniciarFluxoGoogleDrive(pdfBlob);
        } else {
            // Fluxo simples (só baixa a tabela)
            const url = URL.createObjectURL(pdfBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Estrutura_Evento.pdf';
            a.click();
            URL.revokeObjectURL(url);
        }
    } catch (error) {
        console.error("Erro ao gerar PDF base:", error);
        alert("Ocorreu um erro ao gerar o PDF da tabela.");
    } finally {
        // Devolve os botões X
        botoesX.forEach(btn => btn.style.display = 'inline-block');
    }
}

// 10.2 FLUXO DO GOOGLE DRIVE
async function iniciarFluxoGoogleDrive(pdfTabelaBlob) {
    try {
        // 1. Autenticação (OAuth 2.0)
        const tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: 'https://www.googleapis.com/auth/drive.readonly',
            callback: async (tokenResponse) => {
                if (tokenResponse && tokenResponse.access_token) {
                    googleAccessToken = tokenResponse.access_token;
                    abrirGooglePicker(pdfTabelaBlob);
                } else {
                    alert("Não foi possível autenticar no Google. Verifique se permitiu pop-ups.");
                }
            },
        });
        tokenClient.requestAccessToken();
    } catch (error) {
        console.error("Erro no OAuth:", error);
        alert("Erro ao tentar conectar com o Google Drive.");
    }
}

// 10.3 GOOGLE PICKER (Janela para escolher os arquivos)
function abrirGooglePicker(pdfTabelaBlob) {
    gapi.load('client:picker', async () => {
        try {
            await gapi.client.init({
                apiKey: GOOGLE_API_KEY,
            });
            
            // Cria o Picker
            const view = new google.picker.View(google.picker.ViewId.DOCS);
            view.setMimeTypes("application/pdf"); // Apenas PDFs

            const picker = new google.picker.PickerBuilder()
                .enableFeature(google.picker.Feature.MULTISELECT_ENABLED) // Permite escolher vários
                .setDeveloperKey(GOOGLE_API_KEY)
                .setOAuthToken(googleAccessToken)
                .addView(view)
                .setCallback((data) => {
                    if (data.action === google.picker.Action.PICKED) {
                        const arquivos = data.docs; // Lista de arquivos escolhidos
                        unirPDFs(pdfTabelaBlob, arquivos);
                    } else if (data.action === google.picker.Action.CANCEL) {
                        // Se cancelar, baixa só a tabela
                        const url = URL.createObjectURL(pdfTabelaBlob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = 'Estrutura_Evento.pdf';
                        a.click();
                    }
                })
                .build();
            picker.setVisible(true);

        } catch (error) {
            console.error("Erro no Picker:", error);
            alert("Erro ao abrir a janela do Google Drive. Certifique-se de que a API Picker está ativada.");
        }
    });
}

// 10.4 JUNTAR OS ARQUIVOS (Tabela + Partituras)
async function unirPDFs(pdfTabelaBlob, arquivosDrive) {
    try {
        alert("Baixando e juntando arquivos... Isso pode levar alguns segundos.");
        
        // Carrega as bibliotecas
        const { PDFDocument } = PDFLib;
        
        // Cria um novo documento
        const pdfFinal = await PDFDocument.create();
        
        // 1. Adiciona a Tabela (em modo paisagem)
        const tabelaBuffer = await pdfTabelaBlob.arrayBuffer();
        const docTabela = await PDFDocument.load(tabelaBuffer);
        const paginasTabela = await pdfFinal.copyPages(docTabela, docTabela.getPageIndices());
        paginasTabela.forEach(p => pdfFinal.addPage(p));
        
        // 2. Adiciona os PDFs do Drive
        for (const arquivo of arquivosDrive) {
            // Baixa o arquivo via Drive API
            const response = await fetch(`https://www.googleapis.com/drive/v3/files/${arquivo.id}?alt=media`, {
                headers: { Authorization: `Bearer ${googleAccessToken}` }
            });
            if (!response.ok) throw new Error(`Erro ao baixar ${arquivo.name}`);
            
            const arrayBuffer = await response.arrayBuffer();
            const docDrive = await PDFDocument.load(arrayBuffer);
            
            const paginasDrive = await pdfFinal.copyPages(docDrive, docDrive.getPageIndices());
            paginasDrive.forEach(p => pdfFinal.addPage(p));
        }
        
        // 3. Salva e baixa o arquivo final
        const pdfBytes = await pdfFinal.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Estrutura_Completa.pdf';
        a.click();
        
        alert("PDF gerado com sucesso!");
        
    } catch (error) {
        console.error("Erro ao juntar PDFs:", error);
        alert("Erro ao juntar os arquivos: " + error.message);
    }
}
