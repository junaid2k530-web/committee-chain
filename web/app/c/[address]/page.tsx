"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { isAddress, type Address } from "viem";
import { CommitteeView } from "@/components/committee/CommitteeView";
import { NotDeployed, Panel } from "@/components/ui";
import { deployment } from "@/lib/contracts";

export default function CommitteePage() {
  const { address } = useParams<{ address: string }>();
  if (!deployment) return <NotDeployed />;
  if (!address || !isAddress(address)) {
    return (
      <Panel title="That isn’t a committee address">
        <Link href="/" className="text-leaf underline">
          Back to all committees
        </Link>
      </Panel>
    );
  }
  return <CommitteeView address={address as Address} />;
}
