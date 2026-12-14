import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class GroupAnagrams {
    public List<List<String>> groupAnagrams(String[] strs) {

        HashMap<String, List<String>> mapKeyToString = new HashMap<>();
        for (String s : strs) {
            char[] arr = s.toCharArray();
            Arrays.sort(arr);
            String key = new String(arr);
            mapKeyToString.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
        }
        return new ArrayList<>(mapKeyToString.values());
    }

    public List<List<String>> groupAnagramsUsingFrequenceArrayTechnique(String[] strs) {
        Map<String, List<String>> map = new HashMap<>();

        for (String s : strs) {
            // empty array of 26 alphabets
            int[] count = new int[26];
            for (char c : s.toCharArray()) {
                count[c - 'a']++;
                // increment only required position
            }

            StringBuilder sb = new StringBuilder();
            for (int n : count) {
                sb.append(n).append('#');
            }

            map.computeIfAbsent(sb.toString(), k -> new ArrayList<>()).add(s);
        }
        return new ArrayList<>(map.values());
    }

    public boolean isAnagram(String s, String t) {
        return getAngramKey(s).equals(getAngramKey(t));
    }

    private String getAngramKey(String s) {
        int[] count = new int[26];
        for (char c : s.toCharArray()) {
            count[c - 'a']++;
            // increment only required position
        }

        StringBuilder sb = new StringBuilder();
        for (int n : count) {
            sb.append(n).append('#');
        }
        return sb.toString();
    }

    public boolean isAnagramUsingSingleArray(String s, String t) {
        if (s.length() != t.length())
            return false;

        int[] count = new int[26];
        for (int i = 0; i < s.length(); i++) {
            count[s.charAt(i) - 'a']++;
            count[t.charAt(i) - 'a']--;
        }
        for (int n : count) {
            if (n != 0)
                return false;
        }
        return true;
    }
}
