"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Check, LoaderCircle, LogOut, Trash2 } from "lucide-react";
import { removeAvatar, saveAvatar, saveProfile, signOutOthers, type FormState } from "@/lib/actions";
import { Avatar, cx } from "./ui";
import { ConfirmButton } from "./dialog";
import { Feedback, Submit, useForm } from "./forms";

export const COLORS = ["#0a84ff", "#30d158", "#ff9f0a", "#bf5af2", "#ff375f", "#64d2ff", "#5e5ce6", "#ffd60a", "#ac8e68", "#ff453a"];

/** Recorta o quadrado do centro da imagem e reduz para 320 px, em JPEG. */
async function square(file: Blob, size = 320): Promise<string> {
  const src = await new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => fail(new Error("imagem inválida"));
    i.src = src;
  });
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.86);
}

/** A foto grande do perfil, com os botões de trocar e remover. */
export function AvatarEditor({ name, color, src }: { name: string; color: string; src: string | null }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const shown = preview ?? (removed ? null : src);

  const pick = async (blob: Blob | null | undefined) => {
    if (!blob) return;
    let image: string;
    try {
      image = await square(blob);
    } catch {
      return setState({ error: "Não consegui ler essa imagem. Tente outra foto." });
    }
    setPreview(image);
    setRemoved(false);
    start(async () => {
      const res = await saveAvatar(image);
      setState(res);
      if (res?.error) setPreview(null);
    });
  };

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <button
        type="button"
        onClick={() => file.current?.click()}
        aria-label="Trocar foto de perfil"
        className="press group relative cursor-pointer rounded-full"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void pick(e.dataTransfer.files?.[0]);
        }}
      >
        <span key={shown ?? "none"} className="pop block">
          <Avatar name={name} color={color} src={shown} size={112} />
        </span>
        <span className="absolute -bottom-1 -right-1 grid size-9 place-content-center rounded-full border-[3px] border-surface bg-accent text-on-accent transition-transform duration-500 ease-bounce group-hover:scale-110">
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />}
        </span>
      </button>
      <input
        ref={file}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-plain h-9" disabled={pending} onClick={() => file.current?.click()}>
          {shown ? "Trocar foto" : "Escolher foto"}
        </button>
        {shown && (
          <ConfirmButton
            className="btn btn-plain h-9 !text-bad-ink hover:!bg-bad/12"
            disabled={pending}
            title="Remover a sua foto?"
            message="O perfil volta a mostrar as suas iniciais."
            confirmLabel="Remover"
            danger
            onConfirm={async () => {
              const res = await removeAvatar();
              setState(res);
              if (!res?.error) {
                setPreview(null);
                setRemoved(true);
              }
            }}
          >
            <Trash2 className="size-4" aria-hidden /> Remover
          </ConfirmButton>
        )}
      </div>
      {state?.error && (
        <p role="alert" className="shake text-[13px] font-medium text-bad-ink">
          {state.error}
        </p>
      )}
      <p className="text-[13px] leading-snug text-ink-3">JPG, PNG ou WebP. A foto é recortada em quadrado e aparece para todo o time.</p>
    </div>
  );
}

/** Nome, frase e cor do perfil. */
export function ProfileForm({ name, bio, color }: { name: string; bio: string | null; color: string }) {
  const [state, onSubmit, pending] = useForm(saveProfile);
  const [picked, setPicked] = useState(color);
  const [text, setText] = useState(bio ?? "");
  const colors = COLORS.includes(color) ? COLORS : [color, ...COLORS];

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="profile-name" className="label">
          Nome
        </label>
        <input id="profile-name" name="name" required minLength={2} maxLength={60} defaultValue={name} className="field" autoComplete="name" />
      </div>
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="profile-bio" className="label !mb-0">
            Frase <span className="font-normal text-ink-3">(opcional)</span>
          </label>
          <span className="text-xs tabular-nums text-ink-3">{text.length}/120</span>
        </div>
        <input id="profile-bio" name="bio" maxLength={120} value={text} onChange={(e) => setText(e.target.value)} className="field" placeholder="Ex.: Turno da manhã · links da loja" />
      </div>
      <fieldset>
        <legend className="label">Cor</legend>
        <div className="flex flex-wrap gap-2.5">
          {colors.map((c) => (
            <label key={c} className="press relative cursor-pointer" title={c}>
              <input type="radio" name="color" value={c} checked={picked === c} onChange={() => setPicked(c)} className="peer sr-only" />
              <span
                className={cx(
                  "grid size-9 place-content-center rounded-full text-white ring-offset-2 ring-offset-surface transition-shadow duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-accent",
                  picked === c && "ring-2 ring-ink",
                )}
                style={{ background: c }}
              >
                {picked === c && <Check className="stamp size-4" strokeWidth={3.5} aria-hidden />}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-[13px] leading-snug text-ink-3">Aparece atrás das suas iniciais quando não há foto.</p>
      </fieldset>
      <Feedback state={state} />
      <Submit pending={pending}>Salvar perfil</Submit>
    </form>
  );
}

/** Botão que desconecta os outros aparelhos de quem está logado. */
export function SignOutOthersButton({ others }: { others: number }) {
  const [state, setState] = useState<FormState>(null);
  if (others === 0 && !state) return null;
  return (
    <div className="space-y-2">
      {others > 0 && (
        <ConfirmButton
          className="btn btn-danger"
          title="Sair dos outros aparelhos?"
          message={`${others} aparelho${others === 1 ? "" : "s"} além deste ${others === 1 ? "vai" : "vão"} precisar entrar de novo.`}
          confirmLabel="Sair"
          danger
          onConfirm={async () => setState(await signOutOthers())}
        >
          <LogOut className="size-4" aria-hidden /> Sair dos outros aparelhos
        </ConfirmButton>
      )}
      <Feedback state={state} />
    </div>
  );
}
