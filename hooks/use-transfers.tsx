import { getManagerTransferData } from "@/services";
import type { TransferHistory } from "@/utils/suggested-transfers";
import { useQuery } from "@tanstack/react-query";

const useTransfers = ({ managerId }: { managerId?: number | string | null }) => {
  const { data: transfers, isLoading: isLoadingTransfers, error: errorTransfers } = useQuery({
    queryKey: ["transfers", managerId],
    queryFn: async (): Promise<TransferHistory[]> => {
      const data = await getManagerTransferData(managerId!);
      if (!Array.isArray(data)) throw new Error("Transfer history unavailable");
      return data;
    },
    enabled: !!managerId,
    retry: 1,
  });

  return { transfers, isLoadingTransfers, errorTransfers };
};

export default useTransfers;
