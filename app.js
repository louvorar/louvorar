// 1. CHAVES DO FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyBctoENUqGBMTBVIuAEOr-zyMCK4-fLi5U",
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

// NOVA FUNÇÃO: ALTERAR A PRÓPRIA SENHA
function alterarMinhaSenha() {
    if (!auth.currentUser) return;
    const email = auth.currentUser.email;
    
    const confirmar = confirm(`Deseja alterar sua senha?\n\nUm e-mail com um link seguro será enviado para: ${email}\n\nBasta clicar no link do e-mail para criar uma nova senha.`);
    
    if (confirmar) {
        auth.sendPasswordResetEmail(email)
            .then(() => {
                alert("E-mail enviado! Verifique sua caixa de entrada (e a pasta de spam).");
            })
            .catch((error) => {
                console.error("Erro ao enviar e-mail:", error);
                alert("Erro ao enviar o e-mail de redefinição: " + error.message);
            });
    }
}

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
    const filtroIgreja = document.getElementById('filtro-grupo').value; 
    
    tabela.innerHTML = "<tr><td colspan='5' style='text-align:center; padding: 20px;'>Buscando dados...</td></tr>";
    
    db.collection('membros').get().then((querySnapshot) => {
        tabela.innerHTML = ""; 
        let contador = 0;

        querySnapshot.forEach((doc) => {
            const membro = doc.data();
            
            if (abaMembrosAtual === 'area' && !membro.ehGrupoArea) return;
            if (filtroIgreja !== 'todos' && membro.grupoLocal !== filtroIgreja) return;

            contador++;
            const tr = document.createElement('tr');
            const funcoes = membro.funcoes ? membro.funcoes.join(', ') : '';
            const isArea = membro.ehGrupoArea ? "Sim" : "Não";

            let botoesAcao = "";
            if (meuNivelAcesso === 'admin' || (meuNivelAcesso === 'lider' && meuGrupoLocal === membro.grupoLocal)) {
                botoesAcao = `
                    <button onclick="prepararEdicao('${doc.id}')" class="btn-acao-tabela">✏️</button>
                    <button onclick="excluirMembro('${doc.id}', '${membro.nome}')" class="btn-acao-tabela">🗑️</button>
                `;
            } else {
                botoesAcao = `<span style="font-size:12px; color:#94a3b8;">Sem permissão</span>`;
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
            tabela.innerHTML = "<tr><td colspan='5' style='text-align:center; padding: 20px;'>Nenhum membro encontrado com esses filtros.</td></tr>";
        }
    }).catch((error) => {
        console.error("Erro ao buscar membros: ", error);
        tabela.innerHTML = "<tr><td colspan='5' style='color:#ef4444; text-align:center; padding: 20px;'>Erro ao carregar os dados.</td></tr>";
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
    tabela.innerHTML = "<tr><td colspan='4' style='text-align:center; padding: 20px;'>Buscando eventos...</td></tr>";

    db.collection('eventos').orderBy('data', 'desc').get().then((querySnapshot) => {
        tabela.innerHTML = "";
        if (querySnapshot.empty) {
            tabela.innerHTML = "<tr><td colspan='4' style='text-align:center; padding: 20px;'>Nenhum evento criado ainda.</td></tr>";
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

            let botoesAcao = `<button onclick="copiarLink('${linkPublico}')" class="btn-acao-tabela btn-copiar">Copiar Link</button>`;
            
            if (meuNivelAcesso === 'admin' || evento.criadorEmail === emailUsuario) {
                botoesAcao += `
                    <button onclick="abrirModalEvento('${doc.id}')" class="btn-acao-tabela">✏️</button>
                    <button onclick="excluirEvento('${doc.id}', '${evento.titulo}')" class="btn-acao-tabela">🗑️</button>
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
        tabela.innerHTML = "<tr><td colspan='4' style='color:#ef4444; text-align:center; padding: 20px;'>Erro ao carregar eventos.</td></tr>";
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
    
    document.querySelector('.area-tabela-estrutura').innerHTML = `
        <div style="display:flex; justify-content:center; align-items:center; height:200px; color:#64748b; font-size:15px; text-align:center; padding: 20px;">
            Selecione um evento no menu acima para começar a montar a estrutura.
        </div>`;
    document.getElementById('lista-disponiveis').innerHTML = "<span style='color: #64748b;'>Carregue um evento para ver...</span>";
    
    estruturaAtual = {};
    pessoasAlocadas = [];
    disponiveisEvento = [];
    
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
    
    document.getElementById('lista-disponiveis').innerHTML = "<span style='color: #64748b;'>Buscando disponíveis...</span>";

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
        document.getElementById('lista-disponiveis').innerHTML = "<span style='color: #ef4444;'>Erro ao carregar.</span>";
    });
}

function desenharTabelaExcel() {
    const container = document.querySelector('.area-tabela-estrutura');
    
    const renderCelula = (func, index) => {
        const p = estruturaAtual[func] && estruturaAtual[func][index];
        if (!p) {
            return `<div onclick="abrirModalSelecao('${func}')" style="min-height:35px; width:100%; cursor:pointer;"></div>`;
        }
        return `<div style="display:flex; justify-content:space-between; align-items:center; width: 100%; padding: 2px 5px;">
                    <span style="font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #1e293b;">${p.nome}</span>
                    <span onclick="removerAlocado('${func}', '${p.id}', ${index})" style="cursor:pointer; color:#ef4444; font-weight:bold; padding: 0 5px; font-size: 18px;" class="btn-remover-pdf">×</span>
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
                <th class="cab-verde" style="width: 50px;">MIC</th>
                <th class="cab-verde">Nome</th>
                <th class="cab-verde" style="width: 50px;">MIC</th>
                <th class="cab-verde">Nome</th>
                <th class="cab-verde" style="width: 50px;">MIC</th>
                <th class="cab-verde">Nome</th>
                <th class="cab-verde" style="width: 50px;">MIC</th>
                <th class="cab-verde">Nome</th>
            </tr>
        </thead>
        <tbody>
    `;

    for (let i = 0; i < maxVozes; i++) {
        html += `<tr>`;
        
        html += `<td class="celula-mic" contenteditable="true" onblur="salvarMic(this.innerText, 'Soprano', ${i})">${getMic('Soprano', i)}</td>`;
        html += `<td class="celula-nome">${renderCelula('Soprano', i)}</td>`;
        
        html += `<td class="celula-mic" contenteditable="true" onblur="salvarMic(this.innerText, 'Contralto', ${i})">${getMic('Contralto', i)}</td>`;
        html += `<td class="celula-nome">${renderCelula('Contralto', i)}</td>`;
        
        html += `<td class="celula-mic" contenteditable="true" onblur="salvarMic(this.innerText, 'Tenor', ${i})">${getMic('Tenor', i)}</td>`;
        html += `<td class="celula-nome">${renderCelula('Tenor', i)}</td>`;
        
        html += `<td class="celula-mic" contenteditable="true" onblur="salvarMic(this.innerText, 'Baixo', ${i})">${getMic('Baixo', i)}</td>`;
        html += `<td class="celula-nome">${renderCelula('Baixo', i)}</td>`;
        
        html += `</tr>`;
    }

    html += `<tr><td colspan="8" class="linha-separadora"></td></tr>`;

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
        html += `<td class="cab-azul" style="width: 50px;">${inst1.tipo}</td>`;
        html += `<td class="cab-azul" style="text-align:right;">${inst1.nome}</td>`;
        html += `<td colspan="2" class="celula-nome">${renderCelula(inst1.nome, 0)}</td>`;
        
        if (inst2) {
            html += `<td class="cab-azul" style="width: 50px;">${inst2.tipo}</td>`;
            html += `<td class="cab-azul" style="text-align:right;">${inst2.nome}</td>`;
            html += `<td colspan="2" class="celula-nome">${renderCelula(inst2.nome, 0)}</td>`;
        } else {
            html += `<td colspan="4"></td>`;
        }
        html += `</tr>`;
    }

    html += `
        <tr>
            <td colspan="2" class="cab-vermelho" style="text-align:left; padding-left:10px;">REGÊNCIA:</td>
            <td colspan="6" class="celula-nome">${renderCelula('Regência', 0)}</td>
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
        pool.innerHTML = "<span style='color: #64748b;'>Todos os disponíveis já foram alocados!</span>";
    } else {
        restantes.forEach(p => {
            const obsIcon = p.obs ? `<br><small style="color:#e11d48; font-weight: 500;">⚠️ ${p.obs}</small>` : '';
            pool.innerHTML += `
                <div class="item-disponivel" onclick="alocarPeloPool('${p.id}')">
                    <strong>${p.nome}</strong><br>
                    <small style="color:#64748b;">${p.funcoes.join(', ')}</small>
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
            <label style="display:flex; align-items:center; padding:12px 10px; border-bottom:1px solid #e2e8f0; cursor:pointer;">
                <input type="checkbox" value="${p.id}" style="width:20px; height:20px; margin-right:12px; accent-color: #10b981;">
                <span><strong>${p.nome}</strong> <small style="color:#64748b;">${obs}</small></span>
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

// 9. GERENCIAMENTO DE USUÁRIOS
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
    tabela.innerHTML = "<tr><td colspan='5' style='text-align:center; padding: 20px;'>Buscando usuários...</td></tr>";

    db.collection('usuarios').get().then((querySnapshot) => {
        tabela.innerHTML = "";
        if (querySnapshot.empty) {
            tabela.innerHTML = "<tr><td colspan='5' style='text-align:center; padding: 20px;'>Nenhum usuário cadastrado.</td></tr>";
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
                <td style="white-space: nowrap;">
                    <button onclick="resetarSenhaUsuario('${doc.id}')" class="btn-acao-tabela" title="Enviar e-mail de redefinição">🔑</button>
                    <button onclick="removerUsuario('${doc.id}')" class="btn-acao-tabela" title="Remover acesso">🗑️</button>
                </td>
            `;
            tabela.appendChild(tr);
        });
    }).catch((error) => {
        console.error("Erro ao buscar usuários: ", error);
        tabela.innerHTML = "<tr><td colspan='5' style='color:#ef4444; text-align:center; padding: 20px;'>Erro ao carregar usuários.</td></tr>";
    });
}

// NOVA FUNÇÃO: ADMIN RESETA A SENHA DE ALGUÉM
function resetarSenhaUsuario(email) {
    if (confirm(`Deseja enviar um e-mail de redefinição de senha para:\n${email}?`)) {
        auth.sendPasswordResetEmail(email)
            .then(() => {
                alert("E-mail de redefinição enviado com sucesso! Peça para a pessoa verificar a caixa de entrada e o spam.");
            })
            .catch((error) => {
                console.error("Erro ao enviar e-mail:", error);
                alert("Erro ao enviar o e-mail: " + error.message);
            });
    }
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
// 10. GERAR PDF E ANEXOS (FLUXO HÍBRIDO)
// ==========================================

async function gerarPDF() {
    const idEvento = document.getElementById('select-evento-estrutura').value;
    if (!idEvento) { alert("Selecione um evento primeiro."); return; }

    const botoesX = document.querySelectorAll('.btn-remover-pdf');
    botoesX.forEach(btn => btn.style.display = 'none');

    const elemento = document.getElementById('area-tabela-para-pdf');
    
    const opt = {
        margin:       [10, 10, 10, 10],
        filename:     'Estrutura_Temporaria.pdf',
        image:        { type: 'jpeg', quality: 1 },
        html2canvas:  { scale: 3, useCORS: true },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    try {
        const pdfBlob = await html2pdf().set(opt).from(elemento).outputPdf('blob');
        const anexar = confirm("PDF da tabela gerado!\n\nDeseja anexar partituras a este PDF?");
        
        if (anexar) {
            // Se estiver no APP (WebView) ou Celular, usa a janela nativa de arquivos
            if (window.Capacitor || window.navigator.userAgent.includes('wv') || /Android/i.test(navigator.userAgent)) {
                document.getElementById('input-anexo-pdf').click();
                window.pdfTabelaTemporaria = pdfBlob; 
            } else {
                // Se estiver no PC, usa o Google Drive Picker
                await iniciarFluxoGoogleDrive(pdfBlob);
            }
        } else {
            baixarPDF(pdfBlob, 'Estrutura_Evento.pdf');
        }
    } catch (error) {
        console.error("Erro ao gerar PDF base:", error);
        alert("Ocorreu um erro ao gerar o PDF da tabela.");
    } finally {
        botoesX.forEach(btn => btn.style.display = 'inline-block');
    }
}

document.getElementById('input-anexo-pdf').addEventListener('change', async function(event) {
    const files = event.target.files;
    if (files.length === 0) return;
    
    await unirPDFsLocais(window.pdfTabelaTemporaria, files);
    event.target.value = ''; 
});

async function unirPDFsLocais(pdfTabelaBlob, files) {
    try {
        alert("Lendo e juntando arquivos... Isso pode levar alguns segundos.");
        const { PDFDocument } = PDFLib;
        const pdfFinal = await PDFDocument.create();
        
        const tabelaBuffer = await pdfTabelaBlob.arrayBuffer();
        const docTabela = await PDFDocument.load(tabelaBuffer);
        const paginasTabela = await pdfFinal.copyPages(docTabela, docTabela.getPageIndices());
        paginasTabela.forEach(p => pdfFinal.addPage(p));
        
        for (let i = 0; i < files.length; i++) {
            const arrayBuffer = await files[i].arrayBuffer();
            const docDrive = await PDFDocument.load(arrayBuffer);
            const paginasDrive = await pdfFinal.copyPages(docDrive, docDrive.getPageIndices());
            paginasDrive.forEach(p => pdfFinal.addPage(p));
        }
        
        const pdfBytes = await pdfFinal.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        baixarPDF(blob, 'Estrutura_Completa.pdf');
        
    } catch (error) {
        console.error("Erro ao juntar PDFs locais:", error);
        alert("Erro ao juntar os arquivos: " + error.message);
    }
}

function baixarPDF(blob, nomeArquivo) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nomeArquivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    alert("Download iniciado!");
}

// --- MÉTODOS PARA PC (GOOGLE DRIVE) ---
async function iniciarFluxoGoogleDrive(pdfTabelaBlob) {
    try {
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

function abrirGooglePicker(pdfTabelaBlob) {
    gapi.load('client:picker', async () => {
        try {
            await gapi.client.init({ apiKey: GOOGLE_API_KEY });
            const view = new google.picker.DocsView(google.picker.ViewId.DOCS)
                .setMimeTypes("application/pdf")
                .setIncludeFolders(true)
                .setSelectFolderEnabled(false);

            const picker = new google.picker.PickerBuilder()
                .enableFeature(google.picker.Feature.MULTISELECT_ENABLED) 
                .setDeveloperKey(GOOGLE_API_KEY)
                .setOAuthToken(googleAccessToken)
                .addView(view)
                .setCallback((data) => {
                    if (data.action === google.picker.Action.PICKED) {
                        unirPDFsDrive(pdfTabelaBlob, data.docs);
                    } else if (data.action === google.picker.Action.CANCEL) {
                        baixarPDF(pdfTabelaBlob, 'Estrutura_Evento.pdf');
                    }
                }).build();
            picker.setVisible(true);
        } catch (error) {
            console.error("Erro no Picker:", error);
            alert("Erro ao abrir a janela do Google Drive.");
        }
    });
}

async function unirPDFsDrive(pdfTabelaBlob, arquivosDrive) {
    try {
        alert("Baixando e juntando arquivos...");
        const { PDFDocument } = PDFLib;
        const pdfFinal = await PDFDocument.create();
        
        const tabelaBuffer = await pdfTabelaBlob.arrayBuffer();
        const docTabela = await PDFDocument.load(tabelaBuffer);
        const paginasTabela = await pdfFinal.copyPages(docTabela, docTabela.getPageIndices());
        paginasTabela.forEach(p => pdfFinal.addPage(p));
        
        for (const arquivo of arquivosDrive) {
            const response = await fetch(`https://www.googleapis.com/drive/v3/files/${arquivo.id}?alt=media`, {
                headers: { Authorization: `Bearer ${googleAccessToken}` }
            });
            if (!response.ok) throw new Error(`Erro ao baixar ${arquivo.name}`);
            
            const arrayBuffer = await response.arrayBuffer();
            const docDrive = await PDFDocument.load(arrayBuffer);
            const paginasDrive = await pdfFinal.copyPages(docDrive, docDrive.getPageIndices());
            paginasDrive.forEach(p => pdfFinal.addPage(p));
        }
        
        const pdfBytes = await pdfFinal.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        baixarPDF(blob, 'Estrutura_Completa.pdf');
    } catch (error) {
        console.error("Erro ao juntar PDFs:", error);
        alert("Erro ao juntar os arquivos: " + error.message);
    }
}
