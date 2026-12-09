import {Link} from "react-router-dom";
import {StatusBadge} from "@/shared/ui/display/status-badge.tsx";
import type {AdminMessage} from "@/shared/api/messages/messagesApi.ts";

const formatDate = (value: string | null) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("ru-RU");
};

export const messageColumns = [
    {
        id: "name",
        accessorFn: (row: AdminMessage) => [row.id, row.name, row.email, row.phone].filter(Boolean).join(" "),
        header: "Отправитель",
        sortFn: (a: {original: AdminMessage}, b: {original: AdminMessage}) => {
            const sender = (row: AdminMessage) => row.name?.trim() || row.email || row.phone || "Покупатель";
            return sender(a.original).localeCompare(sender(b.original), "ru");
        },
        size: 220,
        cell: ({row}: {row: {original: AdminMessage}}) => {
            const sender =
                row.original.name?.trim() ||
                row.original.email ||
                row.original.phone ||
                "Покупатель";
            const contact = [row.original.email, row.original.phone]
                .filter(Boolean)
                .join(" · ");

            return (
                <div className="flex flex-col">
                    <Link to={`${row.original.id}`} onClick={(event) => event.stopPropagation()} className="truncate text-[13px] font-medium text-ink hover:underline focus-visible:outline-2">{sender}</Link>
                    {contact && (
                        <span className="truncate text-[11px] text-muted-foreground">{contact}</span>
                    )}
                </div>
            );
        },
    },
    {
        id: "message",
        accessorFn: (row: AdminMessage) => row.message,
        header: "Сообщение",
        size: 360,
        cell: ({row}: {row: {original: AdminMessage}}) => (
            <p className="line-clamp-2 max-w-[360px] text-[13px] text-ink/80">
                {row.original.message}
            </p>
        ),
    },
    {
        id: "hasContact",
        accessorFn: (row: AdminMessage) => Boolean(row.email || row.phone),
        header: "Канал ответа",
        size: 140,
        cell: ({row}: {row: {original: AdminMessage}}) => (
            <StatusBadge tone={row.original.email || row.original.phone ? "success" : "danger"}>
                {row.original.email || row.original.phone ? "Есть контакт" : "Нет контакта"}
            </StatusBadge>
        ),
    },
    {
        id: "createdAt",
        accessorFn: (row: AdminMessage) => row.createdAt ?? "",
        header: "Получено",
        size: 180,
        cell: ({row}: {row: {original: AdminMessage}}) => (
            <time className="text-[12px] text-muted-foreground" dateTime={row.original.createdAt ?? undefined}>
                {formatDate(row.original.createdAt)}
            </time>
        ),
    },
];
