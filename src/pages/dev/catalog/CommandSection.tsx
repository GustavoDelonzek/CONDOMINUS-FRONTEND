import { useState } from "react";
import { ArrowRight, Building, Search, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { softToneClasses } from "@/components/ui/badgeVariants";
import { Button } from "@/components/ui/Button";
import {
  CommandDialog,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandList,
} from "@/components/ui/CommandDialog";
import { InitialsAvatar } from "@/components/ui/InitialsAvatar";
import { Kbd } from "@/components/ui/Kbd";
import { colorFor, initialsFor } from "@/lib/avatar";
import { searchShortcutLabel } from "@/lib/platform";
import { toast } from "@/lib/toast";
import { CatalogItem, Example } from "./CatalogParts";

const DOC = { anchor: "87-commanddialog-e-kbd", section: "§8.7" };

const ITEMS = [
  {
    value: "r1",
    group: "Moradores",
    title: "Ana Ribeiro",
    description: "Proprietário · Bloco A - 101 · +55 11 9****-0101",
  },
  {
    value: "u1",
    group: "Unidades",
    title: "Bloco B - 402",
    description: "João Teixeira",
  },
  {
    value: "o1",
    group: "Ocorrências",
    title: "OC-12 · Vazamento na garagem",
    description: "Aberta por Ana Ribeiro · há 2 h",
  },
  { value: "p1", group: "Ir para", title: "Ir para Relatório" },
];

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function CommandDemo() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const visible = ITEMS.filter((item) =>
    normalize(`${item.title} ${item.description ?? ""}`).includes(
      normalize(query.trim()),
    ),
  );
  const groups = [...new Set(visible.map((item) => item.group))];

  function icon(value: string, title: string) {
    if (value.startsWith("r"))
      return (
        <InitialsAvatar initials={initialsFor(title)} color={colorFor(value)} />
      );
    const Icon = value.startsWith("u")
      ? Building
      : value.startsWith("o")
        ? Wrench
        : ArrowRight;
    return (
      <CommandItemIcon
        className={
          softToneClasses[value.startsWith("o") ? "warning" : "neutral"]
        }
      >
        <Icon />
      </CommandItemIcon>
    );
  }

  return (
    <>
      <Button
        variant="secondary"
        leftIcon={<Search />}
        onClick={() => setOpen(true)}
      >
        Abrir paleta
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Paleta de exemplo"
        shouldFilter={false}
        loop
      >
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Buscar no exemplo"
          aria-label="Buscar no exemplo"
          trailing={<Kbd aria-hidden="true">Esc</Kbd>}
        />
        <CommandList aria-label="Resultados do exemplo">
          {visible.length === 0 && (
            <p className="px-2 py-4 text-body-sm text-muted-foreground">
              Nada encontrado.
            </p>
          )}
          {groups.map((group) => (
            <CommandGroup key={group} heading={group}>
              {visible
                .filter((item) => item.group === group)
                .map((item) => (
                  <CommandItem
                    key={item.value}
                    value={item.value}
                    icon={icon(item.value, item.title)}
                    title={item.title}
                    description={item.description}
                    meta={
                      item.value === "o1" ? (
                        <Badge tone="warning" size="sm" dot>
                          Aberta
                        </Badge>
                      ) : undefined
                    }
                    onSelect={() => {
                      setOpen(false);
                      toast.success(`Abriria ${item.title}`);
                    }}
                  />
                ))}
            </CommandGroup>
          ))}
        </CommandList>
        <CommandFooter>
          <span className="flex items-center gap-1">
            <Kbd aria-hidden="true">↑↓</Kbd> navegar
          </span>
          <span className="flex items-center gap-1">
            <Kbd aria-hidden="true">↵</Kbd> abrir
          </span>
          <span className="flex items-center gap-1">
            <Kbd aria-hidden="true">Esc</Kbd> fechar
          </span>
        </CommandFooter>
      </CommandDialog>
    </>
  );
}

export function CommandCatalog() {
  return (
    <CatalogItem
      id="command"
      title="CommandDialog e Kbd"
      description="Paleta de comandos da busca global (⌘K): campo grande, grupos, opção ativa em --accent, rodapé com as teclas; tela cheia no celular. Kbd mostra teclas e atalhos."
      doc={DOC}
    >
      <Example title="Kbd">
        <Kbd>{searchShortcutLabel()}</Kbd>
        <Kbd>↑↓</Kbd>
        <Kbd>↵</Kbd>
        <Kbd>Esc</Kbd>
      </Example>
      <Example title="CommandDialog (dados de exemplo, sem API)">
        <CommandDemo />
      </Example>
    </CatalogItem>
  );
}
