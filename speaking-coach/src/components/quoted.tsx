import { Text } from "react-native";
import { curly } from "../text";
import { color } from "../theme";

/** Coach text with the speaker's own words in blue. Goes inside a Text. */
export function Quoted({ children }: { children: string }) {
  return curly(children).split(/(“[^”]*”)/).filter(Boolean).map((part, i) =>
    part.startsWith("“") ? <Text key={i} style={{ color: color.blue }}>{part}</Text> : part,
  );
}
