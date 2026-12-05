import {useQuery} from "@tanstack/react-query";
import {Button} from "@site/ui/button";
import {DataTable} from "@/shared/ui/data-table/data-table.tsx";
import {PageHeader} from "@/features/dashboard/components/PageHeader.tsx";
import {messagesApi} from "@/shared/api/messages/messagesApi.ts";
import {messageColumns} from "@/features/messages/list/model/columns.tsx";

export function MessagesTablePage() {
    const {data = [], isLoading, isError, error, refetch} = useQuery({
        queryKey: ["admin", "messages"],
        queryFn: messagesApi.list,
        staleTime: 0,
    });

    return (
        <main className="min-h-full bg-[#F2F2F7] px-4 pb-10 dark:bg-black sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-[1440px]">
                <PageHeader
                    title="Сообщения"
                    description={`Обращения из формы «Связаться с нами» · messages.messages (${data.length})`}
                />
                {isLoading && (
                    <p className="mt-5 text-sm text-muted-foreground">Загружаем сообщения…</p>
                )}
                {isError && (
                    <div
                        role="alert"
                        className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-[#FF3B30]/10 p-4 text-sm text-[#D70015]"
                    >
                        <span>Не удалось загрузить сообщения: {error.message}</span>
                        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
                            Повторить
                        </Button>
                    </div>
                )}
                {!isLoading && !isError && (
                    <section className="mt-5">
                        {data.length === 0 ? (
                            <div className="rounded-[18px] border border-black/[0.06] bg-white p-10 text-center text-sm text-muted-foreground dark:border-white/[0.06] dark:bg-[#1C1C1E]">
                                Сообщений пока нет. Они появятся здесь, как только посетители
                                отправят форму на странице «Связаться».
                            </div>
                        ) : (
                            <DataTable data={data} columns={messageColumns} />
                        )}
                    </section>
                )}
            </div>
        </main>
    );
}
