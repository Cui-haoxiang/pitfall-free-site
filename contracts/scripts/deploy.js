import hre from 'hardhat';

async function main() {
  const ContractFactory = await hre.ethers.getContractFactory('AvoidPitfallVote');
  const contract = await ContractFactory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log(`AvoidPitfallVote deployed to: ${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
