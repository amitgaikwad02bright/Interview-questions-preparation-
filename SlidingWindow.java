import java.util.Arrays;
import java.util.HashSet;

public class SlidingWindow {

    public int lengthOfLongestSubstring(String s) {
        int left=0, right = 0;
        int maxLenth = 0;
        while(right < s.length()) {
            String sub = s.substring(left, right);

            if(sub.indexOf(s.charAt(right)) != -1) {
                left++;
                continue;
            }
            maxLenth = Math.max(maxLenth, right - left + 1);
            right++;
        }
        return maxLenth;
    }

    public int lengthOfLongestSubstringBetter(String s) {
        int left=0, right = 0;
        int maxLenth = 0;
        HashSet<Character> cHashSet = new HashSet<>();
        while(right < s.length()) {
            Character c = s.charAt(right);

            while(cHashSet.contains(c)) {
                
                cHashSet.remove(s.charAt(left));
                left++;
                continue;
            }
            cHashSet.add(c);
            maxLenth = Math.max(maxLenth, right - left + 1);
            right++;
        }
        return maxLenth;
    }

     public int lengthOfLongestSubstringBetterFrequenceArray(String s) {
        int left=0, right = 0;
        int maxLenth = 0;
        int[] freqArray = new int[128];
        Arrays.fill(freqArray, -1);
        while(right < s.length()) {
            Character c = s.charAt(right);

            left = Math.max(left, freqArray[(int)c] + 1);
            freqArray[c] = right;
            maxLenth = Math.max(maxLenth, right - left + 1);
            right++;
        }
        return maxLenth;
    }

}
