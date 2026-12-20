import { useQuery } from "@tanstack/react-query";

import { getQuizData } from "@/lib/queries/quiz";

export function useQuizData(clanId: string, userId: string, disabled: string[] | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["quiz", clanId, userId, disabled ?? []],
    queryFn: () => getQuizData(clanId, disabled ?? []),
    enabled: enabled && !!userId,
    staleTime: 10 * 60_000,
  });
}
