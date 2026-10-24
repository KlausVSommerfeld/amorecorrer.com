/** Marca o campo que a leitura da notificação preencheu (spec 2026-10-23, §6.2 e §6.3). */
const EtiquetaLida = ({ identificador = false }: { identificador?: boolean }) => (
  <span className="lida">
    Lido da notificação · {identificador ? 'confira dígito a dígito' : 'confira'}
  </span>
);

export default EtiquetaLida;
