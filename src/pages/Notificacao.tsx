import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageShell from '../components/PageShell';
import { classificarArquivos } from '../lib/anexos';
import { carregarLista } from '../lib/enquadramentos';
import { ErroDeImagem, fotoParaJpeg, pdfParaJpegs } from '../lib/imagens';
import { lerNotificacao } from '../lib/lerNotificacao';
import {
  CHAVE_NOTIFICACAO_ATUAL, aplicarLeitura, descartarLeitura, gravarLeituraGuardada, lerLeituraGuardada,
  respostasDaLeitura, type LeituraGuardada,
} from '../lib/notificacao';
import {
  CHAVE_ATUAL, RESPOSTAS_VAZIAS, armazenamentoDoNavegador, gravarRespostas, lerRespostas, type RespostasQuestionario,
} from '../lib/questionario';

/** O que o questionário recebe pela navegação: com o armazenamento bloqueado, é a única via. */
export type EstadoDaLeitura = { daLeitura: true; respostas: RespostasQuestionario; guardada: LeituraGuardada };

type Anexo = { arquivo: File; url: string };
type Estado = 'escolhendo' | 'lendo' | 'erro' | 'paginas';


/** Foto em miniatura; PDF, outro tipo ou imagem que o navegador não abre (HEIC fora do Safari) mostram o nome. */
const Miniatura = ({ anexo, indice }: { anexo: Anexo; indice: number }) => {
  const [falhou, setFalhou] = useState(false);
  if (falhou || !anexo.arquivo.type.startsWith('image/')) {
    return <span className="field__value break-all text-sm">{anexo.arquivo.name}</span>;
  }
  return (
    <img src={anexo.url} alt={`Foto ${indice + 1}`} onError={() => setFalhou(true)}
      className="h-40 w-32 rounded border border-rule object-cover" />
  );
};

const Notificacao = () => {
  const navigate = useNavigate();
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [estado, setEstado] = useState<Estado>('escolhendo');
  const [mensagem, setMensagem] = useState('');
  const [destino, setDestino] = useState<EstadoDaLeitura | null>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const entradaRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const anexosRef = useRef(anexos);
  anexosRef.current = anexos;

  useEffect(() => {
    tituloRef.current?.focus();
    return () => {
      controllerRef.current?.abort();
      anexosRef.current.forEach((a) => URL.revokeObjectURL(a.url));
    };
  }, []);

  const selecao = anexos.length ? classificarArquivos(anexos.map((a) => a.arquivo)) : null;

  const escolher = (e: ChangeEvent<HTMLInputElement>) => {
    const novos = Array.from(e.target.files ?? []).map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo) }));
    e.target.value = '';
    setAnexos((atuais) => [...atuais, ...novos]);
    setEstado('escolhendo');
    setMensagem('');
  };

  const remover = (i: number) => {
    setAnexos((atuais) => {
      URL.revokeObjectURL(atuais[i].url);
      return atuais.filter((_, j) => j !== i);
    });
    setEstado('escolhendo');
    setMensagem('');
  };

  const limpar = () => {
    anexos.forEach((a) => URL.revokeObjectURL(a.url));
    setAnexos([]);
    setEstado('escolhendo');
    setMensagem('');
    entradaRef.current?.focus();
  };

  const falhar = (texto: string) => {
    setMensagem(texto);
    setEstado('erro');
  };

  const ler = async () => {
    if (!selecao?.ok) return;
    setEstado('lendo');
    setMensagem('');
    controllerRef.current = new AbortController();

    let imagens: string[];
    let paginasIgnoradas = 0;
    try {
      if (selecao.tipo === 'pdf') {
        ({ imagens, paginasIgnoradas } = await pdfParaJpegs(anexos[0].arquivo));
      } else {
        imagens = await Promise.all(anexos.map((a) => fotoParaJpeg(a.arquivo)));
      }
    } catch (e) {
      falhar(e instanceof ErroDeImagem ? e.message : 'Não conseguimos abrir este arquivo. Tire um print da tela ou outra foto.');
      return;
    }

    const resposta = await lerNotificacao(imagens, { signal: controllerRef.current.signal });
    if (controllerRef.current.signal.aborted) return;
    if (resposta.ok === false) {
      falhar(resposta.mensagem);
      return;
    }

    // Sem a lista, o código não vira enquadramento: o amparo lido entra como texto livre.
    const itens = await carregarLista().catch(() => null);
    const novas = respostasDaLeitura(resposta.leitura, itens);
    const arm = armazenamentoDoNavegador();
    const anterior = lerLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL);
    const respostas = aplicarLeitura(lerRespostas(arm, CHAVE_ATUAL) ?? RESPOSTAS_VAZIAS, anterior?.respostas ?? null, novas);
    const guardada: LeituraGuardada = { versao_formato: 1, leitura: resposta.leitura, respostas: novas };
    gravarRespostas(arm, CHAVE_ATUAL, respostas);
    gravarLeituraGuardada(arm, CHAVE_NOTIFICACAO_ATUAL, guardada);

    const proximo: EstadoDaLeitura = { daLeitura: true, respostas, guardada };
    if (paginasIgnoradas > 0) {
      setDestino(proximo);
      setEstado('paginas');
      return;
    }
    navigate('/questionario', { state: proximo });
  };

  const lendo = estado === 'lendo';

  return (
    <PageShell>
      <div className="container">
        <div className="max-w-3xl">
          <div className="page__head">
            <h1 ref={tituloRef} tabIndex={-1} className="page__title">Fotografe a sua notificação</h1>
          </div>

          <p>
            Lemos a foto e já preenchemos as perguntas e o formulário. Você confere tudo antes de pagar e
            pode mudar o que quiser.
          </p>
          <ul className="mt-4 list-disc space-y-1 pl-5">
            <li>O papel inteiro na foto, sobre uma superfície plana.</li>
            <li>Boa luz, sem reflexo nem sombra sobre o texto.</li>
            <li>Frente e verso, se houver texto atrás — até 4 fotos.</li>
            <li>Recebeu a notificação por e-mail ou aplicativo? Envie o PDF.</li>
          </ul>

          <div className="mt-6">
            <label className="btn btn--ghost cursor-pointer focus-within:ring-2 focus-within:ring-primary">
              {anexos.length ? 'Acrescentar foto' : 'Escolher fotos ou PDF'}
              <input ref={entradaRef} type="file" accept="image/*,application/pdf" multiple className="sr-only"
                onChange={escolher} disabled={lendo} />
            </label>
          </div>

          {anexos.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-4" aria-label="Arquivos escolhidos">
              {anexos.map((a, i) => (
                <li key={a.url} className="flex w-32 flex-col gap-2">
                  <Miniatura anexo={a} indice={i} />
                  <button type="button" className="link-acao self-start" onClick={() => remover(i)} disabled={lendo}>
                    Remover
                  </button>
                </li>
              ))}
            </ul>
          )}

          {selecao?.ok === false && <p className="form-error mt-3" role="alert">{selecao.erro}</p>}

          <p className="form-hint mt-6 max-w-[60ch]">
            A imagem é enviada a um serviço de inteligência artificial só para ler os campos, e não é guardada.{' '}
            <Link to="/privacy" className="underline underline-offset-2">Política de privacidade</Link>
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button type="button" className={`btn ${selecao?.ok && !lendo ? 'btn--solid' : 'btn--disabled'}`}
              onClick={ler} disabled={!selecao?.ok || lendo}>
              {lendo ? 'Lendo…' : 'Ler a notificação'}
            </button>
            <Link to="/questionario" onClick={() => descartarLeitura(armazenamentoDoNavegador())} className="link-acao">Prefiro preencher à mão</Link>
          </div>

          <p role="status" aria-live="polite" className="form-hint mt-3">
            {lendo ? 'Lendo a notificação… isso leva alguns segundos.' : ''}
          </p>

          {estado === 'erro' && (
            <div className="mt-2">
              <p className="form-error" role="alert">{mensagem}</p>
              <div className="mt-3 flex flex-wrap gap-4">
                <button type="button" className="btn btn--ghost" onClick={limpar}>Tentar outra foto</button>
                <Link to="/questionario" onClick={() => descartarLeitura(armazenamentoDoNavegador())} className="btn btn--ghost">Preencher à mão</Link>
              </div>
            </div>
          )}

          {estado === 'paginas' && destino && (
            <div className="mt-2">
              <p role="alert">Lemos as 4 primeiras páginas do PDF.</p>
              <button type="button" className="btn btn--solid mt-3"
                onClick={() => navigate('/questionario', { state: destino })}>
                Continuar
              </button>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
};

export default Notificacao;
