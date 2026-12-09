import {useMemo, useState} from "react";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {Button} from "@site/ui/button";
import {ConfirmDialog} from "@site/ui/confirm-dialog";
import {DataTable} from "@/shared/ui/data-table/data-table.tsx";
import {createOrderColumns} from "./list/model/columns.tsx";
import {orderDeleteDescription} from "./list/model/delete-description.ts";
import {PageHeader} from "@/features/dashboard/components/PageHeader.tsx";
import {ordersApi, type AdminOrder} from "@/shared/api/orders/ordersApi.ts";

export function OrdersListPage() {
    const queryClient = useQueryClient();
    const [pendingDelete, setPendingDelete] = useState<AdminOrder | null>(null);
    const {data = [], isLoading, isError, error, refetch} = useQuery({
        queryKey: ["admin", "orders"],
        queryFn: ordersApi.list,
        staleTime: 0,
    });
    const deleteMutation = useMutation({
        mutationFn: (order: AdminOrder) => ordersApi.remove(order.id, order.status),
        onSuccess: async (_, order) => {
            queryClient.removeQueries({queryKey: ["admin", "orders", order.id], exact: true});
            await Promise.all([
                queryClient.invalidateQueries({queryKey: ["admin", "orders"], exact: true}),
                queryClient.invalidateQueries({queryKey: ["admin-products"]}),
            ]);
        },
    });
    const columns = useMemo(() => createOrderColumns({onDeleteOrder: (order) => {
        if (!deleteMutation.isPending) {
            deleteMutation.reset();
            setPendingDelete(order);
        }
    }}), [deleteMutation.isPending, deleteMutation.reset]);

    return (
        <main className="min-h-full bg-[#F2F2F7] px-4 pb-10 dark:bg-black sm:px-6 lg:px-8">
            <div className="mx-auto w-full max-w-[1440px]">
                <PageHeader title="Заказы" description="Заказы из базы данных" />
                {isLoading && <p className="mt-5 text-sm text-muted-foreground">Загружаем заказы…</p>}
                {isError && (
                    <div role="alert" className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-[#FF3B30]/10 p-4 text-sm text-[#D70015]">
                        <span>Не удалось загрузить заказы: {error.message}</span>
                        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
                            Повторить
                        </Button>
                    </div>
                )}
                {deleteMutation.isError && (
                    <p role="alert" className="mt-4 rounded-xl bg-[#FF3B30]/10 p-4 text-sm text-[#D70015]">
                        Не удалось удалить заказ: {deleteMutation.error.message}
                    </p>
                )}
                {!isLoading && !isError && (
                    <section className="mt-5">
                        <DataTable data={data} columns={columns} />
                    </section>
                )}
                <ConfirmDialog
                    open={Boolean(pendingDelete)}
                    onOpenChange={(open) => {if (!open) setPendingDelete(null);}}
                    title="Удалить заказ?"
                    description={pendingDelete ? orderDeleteDescription(pendingDelete.orderNumber, pendingDelete.status) : ""}
                    cancelLabel="Отмена"
                    confirmLabel="Удалить"
                    destructive
                    onConfirm={() => {
                        if (pendingDelete && !deleteMutation.isPending) deleteMutation.mutate(pendingDelete);
                        setPendingDelete(null);
                    }}
                />
            </div>
        </main>
    );
}
